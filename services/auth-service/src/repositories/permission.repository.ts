import { query } from '../utils/database';
import logger from '../utils/logger';

export interface Permission {
  permissionId: string;
  permissionCode: string;
  description: string;
  module: string;
  isActive: boolean;
  createdAt: Date;
}

export class PermissionRepository {
  /**
   * Create a new permission
   */
  static async create(
    permissionCode: string,
    description: string,
    module: string
  ): Promise<Permission> {
    const sql = `
      INSERT INTO permissions (permission_id, permission_code, description, module, is_active, created_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING 
        permission_id as "permissionId", permission_code as "permissionCode", 
        description, module, is_active as "isActive", created_at as "createdAt"
    `;

    const permissionId = `perm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date();

    const result = await query(sql, [permissionId, permissionCode, description, module, true, now]);
    logger.info('Permission created', { permissionId, permissionCode, module });
    return result.rows[0];
  }

  /**
   * Find permission by code
   */
  static async findByCode(permissionCode: string): Promise<Permission | null> {
    const sql = `
      SELECT 
        permission_id as "permissionId", permission_code as "permissionCode", 
        description, module, is_active as "isActive", created_at as "createdAt"
      FROM permissions
      WHERE permission_code = $1 AND is_active = true
    `;

    const result = await query(sql, [permissionCode]);
    return result.rows[0] || null;
  }

  /**
   * Get permissions by module
   */
  static async getByModule(module: string): Promise<Permission[]> {
    const sql = `
      SELECT 
        permission_id as "permissionId", permission_code as "permissionCode", 
        description, module, is_active as "isActive", created_at as "createdAt"
      FROM permissions
      WHERE module = $1 AND is_active = true
      ORDER BY permission_code
    `;

    const result = await query(sql, [module]);
    return result.rows;
  }

  /**
   * Get all permissions
   */
  static async getAll(): Promise<Permission[]> {
    const sql = `
      SELECT 
        permission_id as "permissionId", permission_code as "permissionCode", 
        description, module, is_active as "isActive", created_at as "createdAt"
      FROM permissions
      WHERE is_active = true
      ORDER BY module, permission_code
    `;

    const result = await query(sql);
    return result.rows;
  }

  /**
   * Assign permission to role
   */
  static async assignToRole(roleId: string, permissionId: string): Promise<void> {
    const sql = `
      INSERT INTO role_permissions (role_id, permission_id, created_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `;

    await query(sql, [roleId, permissionId, new Date()]);
    logger.info('Permission assigned to role', { roleId, permissionId });
  }

  /**
   * Revoke permission from role
   */
  static async revokeFromRole(roleId: string, permissionId: string): Promise<void> {
    const sql = `
      DELETE FROM role_permissions
      WHERE role_id = $1 AND permission_id = $2
    `;

    await query(sql, [roleId, permissionId]);
    logger.info('Permission revoked from role', { roleId, permissionId });
  }

  /**
   * Get permissions for role
   */
  static async getForRole(roleId: string): Promise<Permission[]> {
    const sql = `
      SELECT DISTINCT
        p.permission_id as "permissionId", p.permission_code as "permissionCode", 
        p.description, p.module, p.is_active as "isActive", p.created_at as "createdAt"
      FROM permissions p
      INNER JOIN role_permissions rp ON p.permission_id = rp.permission_id
      WHERE rp.role_id = $1 AND p.is_active = true
      ORDER BY p.module, p.permission_code
    `;

    const result = await query(sql, [roleId]);
    return result.rows;
  }

  /**
   * Bulk assign permissions to role
   */
  static async bulkAssignToRole(roleId: string, permissionIds: string[]): Promise<void> {
    if (permissionIds.length === 0) return;

    const placeholders = permissionIds
      .map((_, index) => `($1, $${index + 2}, $${permissionIds.length + 2})`)
      .join(',');

    const sql = `
      INSERT INTO role_permissions (role_id, permission_id, created_at)
      VALUES ${placeholders}
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `;

    const values = [roleId, ...permissionIds, new Date()];
    await query(sql, values);
    logger.info('Permissions bulk assigned to role', { roleId, count: permissionIds.length });
  }
}
