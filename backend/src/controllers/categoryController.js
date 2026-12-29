const { Complaint, Category, AuthorityCompany } = require('../models');

// ADMIN ANALYTICS: Category complaint counts
exports.getCategoryStats = async (_req, res) => {
  try {
    const categories = await Category.findAll({ attributes: ['id', 'name'] });
    const stats = await Promise.all(categories.map(async (cat) => {
      const complaintCount = await Complaint.count({ where: { categoryId: cat.id } });
      return { id: cat.id, name: cat.name, complaintCount };
    }));
    res.json(stats);
  } catch (error) {
    console.error('Get Category Stats Error:', error.message);
    res.status(500).json({ message: 'Server error while fetching category stats.' });
  }
};

// UPDATE CATEGORY DEPARTMENTS
exports.updateCategoryDepartments = async (req, res) => {
  try {
    const { id } = req.params;
    let departmentIds = req.body?.departmentId;
    if (typeof departmentIds === 'string') {
      try {
        departmentIds = JSON.parse(departmentIds);
      } catch {
        departmentIds = [departmentIds];
      }
    }
    if (!Array.isArray(departmentIds)) {
      departmentIds = departmentIds ? [departmentIds] : [];
    }
    const category = await Category.findByPk(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    // Remove existing associations
    await category.setAuthorityCompanies([]);
    // Add new associations
    if (departmentIds.length > 0) {
      const departments = await AuthorityCompany.findAll({ where: { id: departmentIds } });
      await category.addAuthorityCompanies(departments);
    }
    // Fetch updated category with departments
    const updatedCategory = await Category.findByPk(id, {
      attributes: ['id', 'name', 'description'],
      include: [
        {
          model: AuthorityCompany,
          attributes: ['id', 'name', 'description'],
          through: { attributes: [] },
        },
      ],
    });
    return res.json({
      message: 'Category departments updated successfully.',
      category: updatedCategory,
    });
  } catch (error) {
    console.error('Update Category Departments Error:', error.message);
    res.status(500).json({ message: 'Server error while updating category departments.' });
  }
};

// GET CATEGORIES
exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.findAll({
      attributes: ['id', 'name', 'description'],
      include: [
        {
          model: AuthorityCompany,
          attributes: ['id', 'name', 'description'],
          through: { attributes: [] }, // Exclude join table fields
        },
      ],
    });
    res.json(categories);
  } catch (error) {
    console.error('Get Categories Error:', error.message);
    res.status(500).json({
      message: 'Server error while fetching categories.',
    });
  }
};

// CREATE CATEGORY
exports.createCategory = async (req, res) => {
  try {
    const name = req.body?.name?.trim();
    const description = req.body?.description?.trim();
    // Accept departmentId (single or array)
    let departmentIds = req.body?.departmentId;
    if (typeof departmentIds === 'string') {
      try {
        departmentIds = JSON.parse(departmentIds);
      } catch {
        departmentIds = [departmentIds];
      }
    }
    if (!Array.isArray(departmentIds)) {
      departmentIds = departmentIds ? [departmentIds] : [];
    }

    if (!name) {
      return res.status(400).json({ message: 'Category name is required.' });
    }

    const [category, created] = await Category.findOrCreate({
      where: { name },
      defaults: { description },
    });

    // If new or existing, update department associations if provided
    if (departmentIds.length > 0) {
      // Remove existing associations if any
      await category.setAuthorityCompanies([]);
      // Add new associations
      const departments = await AuthorityCompany.findAll({ where: { id: departmentIds } });
      await category.addAuthorityCompanies(departments);
    }

    // Fetch with departments for response
    const categoryWithDepartments = await Category.findByPk(category.id, {
      attributes: ['id', 'name', 'description'],
      include: [
        {
          model: AuthorityCompany,
          attributes: ['id', 'name', 'description'],
          through: { attributes: [] },
        },
      ],
    });

    return res.status(created ? 201 : 200).json({
      message: created ? 'Category created successfully.' : 'Category already exists.',
      category: categoryWithDepartments,
    });
  } catch (error) {
    console.error('Create Category Error:', error.message);
    res.status(500).json({
      message: 'Server error while creating category.',
    });
  }
};

// DELETE CATEGORY (SAFE)
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ message: 'Category id is required.' });
    }

    const complaintCount = await Complaint.count({ where: { categoryId: id } });
    if (complaintCount > 0) {
      return res.status(400).json({ message: 'Category cannot be deleted because complaints reference it.' });
    }

    const deleted = await Category.destroy({ where: { id } });
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found.' });
    }

    return res.json({ message: 'Category deleted.' });
  } catch (error) {
    console.error('Delete Category Error:', error.message);
    res.status(500).json({ message: 'Server error while deleting category.' });
  }
};
