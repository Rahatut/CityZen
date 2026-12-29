const { Complaint, Category, AuthorityCompany, sequelize, ComplaintAssignment } = require('../models');
const { Op } = require('sequelize');

// DEPARTMENT PERFORMANCE STATS
exports.getDepartmentPerformanceStats = async (_req, res) => {
  try {
    // Get all departments
    const departments = await AuthorityCompany.findAll({ attributes: ['id', 'name', 'description'] });
    // For each department, count active and resolved complaints
    const stats = await Promise.all(departments.map(async (dept) => {
      // Complaints assigned to this department
      const active = await Complaint.count({
        include: [{ model: AuthorityCompany, where: { id: dept.id } }],
        where: { currentStatus: { [Op.in]: ['pending', 'accepted', 'in_progress'] } }
      });
      const resolved = await Complaint.count({
        include: [{ model: AuthorityCompany, where: { id: dept.id } }],
        where: { currentStatus: 'resolved' }
      });
      const total = active + resolved;
      let perf, color;
      if (total > 0) {
        perf = Math.round((resolved / total) * 100) + '%';
        color = '#1E88E5'; // normal color
      } else {
        perf = 'N/A';
        color = '#9CA3AF'; // grey
      }
      return {
        id: dept.id,
        name: dept.name,
        active,
        resolved,
        perf,
        color,
      };
    }));
    res.json(stats);
  } catch (error) {
    console.error('Get Department Performance Stats Error:', error.message);
    res.status(500).json({ message: 'Server error while fetching department performance stats.' });
  }
};

// GET DEPARTMENTS
exports.getDepartments = async (_req, res) => {
  try {
    const departments = await AuthorityCompany.findAll({
      attributes: ['id', 'name', 'description'],
      include: [
        {
          model: sequelize.models.AuthorityCompanyAreas,
          attributes: ['id', 'name', 'latitude', 'longitude', 'radius']
        },
        {
          model: sequelize.models.Category,
          attributes: ['id', 'name', 'description'],
          through: { attributes: [] },
        }
      ],
      order: [['name', 'ASC']]
    });
    res.json(departments);
  } catch (error) {
    console.error('Get Departments Error:', error.message);
    res.status(500).json({
      message: 'Server error while fetching departments.',
    });
  }
};

// CREATE DEPARTMENT
exports.createDepartment = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const name = req.body?.name?.trim();
    const description = req.body?.description?.trim() || null;
    const areas = req.body?.areas || [];

    if (!name) {
      await t.rollback();
      return res.status(400).json({ message: 'Department name is required.' });
    }

    // Check if department already exists
    const existing = await AuthorityCompany.findOne({ where: { name } });
    if (existing) {
      await t.rollback();
      return res.status(400).json({ message: 'Department with this name already exists.' });
    }

    const department = await AuthorityCompany.create(
      { name, description },
      { transaction: t }
    );

    // Create areas if provided
    if (areas.length > 0) {
      const areaRecords = areas.map(area => ({
        authorityCompanyId: department.id,
        name: area.name,
        latitude: area.latitude,
        longitude: area.longitude,
        radius: area.radius
      }));
      await sequelize.models.AuthorityCompanyAreas.bulkCreate(areaRecords, { transaction: t });
    }

    await t.commit();

    // Fetch the created department with areas
    const result = await AuthorityCompany.findByPk(department.id, {
      include: [{
        model: sequelize.models.AuthorityCompanyAreas,
        attributes: ['id', 'name', 'latitude', 'longitude', 'radius']
      }]
    });

    return res.status(201).json({
      message: 'Department created successfully.',
      department: result,
    });
  } catch (error) {
    await t.rollback();
    console.error('Create Department Error:', error.message);
    res.status(500).json({
      message: 'Server error while creating department.',
    });
  }
};

// UPDATE DEPARTMENT
exports.updateDepartment = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const name = req.body?.name?.trim();
    const description = req.body?.description?.trim() || null;
    const areas = req.body?.areas || [];

    if (!id) {
      await t.rollback();
      return res.status(400).json({ message: 'Department id is required.' });
    }

    const department = await AuthorityCompany.findByPk(id);
    if (!department) {
      await t.rollback();
      return res.status(404).json({ message: 'Department not found.' });
    }

    // Check if name is being changed and if new name already exists
    if (name && name !== department.name) {
      const existing = await AuthorityCompany.findOne({ where: { name } });
      if (existing) {
        await t.rollback();
        return res.status(400).json({ message: 'Department with this name already exists.' });
      }
    }

    // Update department
    await department.update(
      { name: name || department.name, description },
      { transaction: t }
    );

    // Handle areas - delete removed ones and upsert provided ones
    const existingAreaIds = areas.filter(a => a.id).map(a => a.id);

    // Delete areas not in the new list
    await sequelize.models.AuthorityCompanyAreas.destroy({
      where: {
        authorityCompanyId: id,
        id: { [Op.notIn]: existingAreaIds }
      },
      transaction: t
    });

    // Update existing areas and create new ones
    for (const area of areas) {
      if (area.id) {
        await sequelize.models.AuthorityCompanyAreas.update(
          {
            name: area.name,
            latitude: area.latitude,
            longitude: area.longitude,
            radius: area.radius
          },
          { where: { id: area.id }, transaction: t }
        );
      } else {
        await sequelize.models.AuthorityCompanyAreas.create(
          {
            authorityCompanyId: id,
            name: area.name,
            latitude: area.latitude,
            longitude: area.longitude,
            radius: area.radius
          },
          { transaction: t }
        );
      }
    }

    await t.commit();

    // Fetch updated department with areas
    const result = await AuthorityCompany.findByPk(id, {
      include: [{
        model: sequelize.models.AuthorityCompanyAreas,
        attributes: ['id', 'name', 'latitude', 'longitude', 'radius']
      }]
    });

    return res.json({
      message: 'Department updated successfully.',
      department: result,
    });
  } catch (error) {
    await t.rollback();
    console.error('Update Department Error:', error.message);
    res.status(500).json({
      message: 'Server error while updating department.',
    });
  }
};

// DELETE DEPARTMENT (SAFE)
exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ message: 'Department id is required.' });
    }

    const assignments = await ComplaintAssignment.count({ where: { authorityCompanyId: id } });
    if (assignments > 0) {
      return res.status(400).json({ message: 'Department cannot be deleted because complaints are assigned to it.' });
    }

    const deleted = await AuthorityCompany.destroy({ where: { id } });
    if (!deleted) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    return res.json({ message: 'Department deleted.' });
  } catch (error) {
    console.error('Delete Department Error:', error.message);
    res.status(500).json({ message: 'Server error while deleting department.' });
  }
};
