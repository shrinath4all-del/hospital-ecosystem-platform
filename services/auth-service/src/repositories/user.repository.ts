import { PoolClient } from 'pg';
import { query } from '../utils/database';
import logger from '../utils/logger';

export interface User {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  hospitalId: string;
  passwordHash: string;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class UserRepository {
  /**
   * Create a new user
   */
  static async create(
    email: string,
    passwordHash: string,
    firstName: string,
    lastName: string,
    phone: string,
    roleId: string,
    hospitalId: string
  ): Promise<User> {
    const sql = `
      INSERT INTO users (
        user_id, email, password_hash, first_name, last_name, 
        phone, role_id, hospital_id, email_verified, is_active, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING 
        user_id as "userId", email, first_name as "firstName", 
        last_name as "lastName", phone, role_id as role, hospital_id as "hospitalId",
        password_hash as "passwordHash", email_verified as "emailVerified",
        is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
    `;

    const userId = `usr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date();

    const result = await query(sql, [
      userId,
      email,
      passwordHash,
      firstName,
      lastName,
      phone,
      roleId,
      hospitalId,
      false,
      true,
      now,
      now,
    ]);

    logger.info('User created', { userId, email });
    return result.rows[0];
  }

  /**
   * Find user by email
   */
  static async findByEmail(email: string): Promise<User | null> {
    const sql = `
      SELECT 
        user_id as "userId", email, first_name as "firstName", 
        last_name as "lastName", phone, role_id as role, hospital_id as "hospitalId",
        password_hash as "passwordHash", email_verified as "emailVerified",
        is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
      FROM users
      WHERE email = $1 AND is_active = true
    `;

    const result = await query(sql, [email]);
    return result.rows[0] || null;
  }

  /**
   * Find user by ID
   */
  static async findById(userId: string): Promise<User | null> {
    const sql = `
      SELECT 
        user_id as "userId", email, first_name as "firstName", 
        last_name as "lastName", phone, role_id as role, hospital_id as "hospitalId",
        password_hash as "passwordHash", email_verified as "emailVerified",
        is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
      FROM users
      WHERE user_id = $1 AND is_active = true
    `;

    const result = await query(sql, [userId]);
    return result.rows[0] || null;
  }

  /**
   * Update user password
   */
  static async updatePassword(userId: string, passwordHash: string): Promise<void> {
    const sql = `
      UPDATE users
      SET password_hash = $1, updated_at = $2
      WHERE user_id = $3
    `;

    await query(sql, [passwordHash, new Date(), userId]);
    logger.info('User password updated', { userId });
  }

  /**
   * Verify email
   */
  static async verifyEmail(userId: string): Promise<void> {
    const sql = `
      UPDATE users
      SET email_verified = true, updated_at = $1
      WHERE user_id = $2
    `;

    await query(sql, [new Date(), userId]);
    logger.info('User email verified', { userId });
  }

  /**
   * Update user profile
   */
  static async updateProfile(
    userId: string,
    firstName: string,
    lastName: string,
    phone: string
  ): Promise<User> {
    const sql = `
      UPDATE users
      SET first_name = $1, last_name = $2, phone = $3, updated_at = $4
      WHERE user_id = $5
      RETURNING 
        user_id as "userId", email, first_name as "firstName", 
        last_name as "lastName", phone, role_id as role, hospital_id as "hospitalId",
        password_hash as "passwordHash", email_verified as "emailVerified",
        is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
    `;

    const result = await query(sql, [firstName, lastName, phone, new Date(), userId]);
    logger.info('User profile updated', { userId });
    return result.rows[0];
  }

  /**
   * Deactivate user
   */
  static async deactivate(userId: string): Promise<void> {
    const sql = `
      UPDATE users
      SET is_active = false, updated_at = $1
      WHERE user_id = $2
    `;

    await query(sql, [new Date(), userId]);
    logger.info('User deactivated', { userId });
  }

  /**
   * Get user with role and permissions
   */
  static async findWithPermissions(userId: string): Promise<any> {
    const sql = `
      SELECT 
        u.user_id as "userId", u.email, u.first_name as "firstName", 
        u.last_name as "lastName", u.phone, u.role_id as role, u.hospital_id as "hospitalId",
        u.email_verified as "emailVerified", u.is_active as "isActive",
        r.role_name as "roleName",
        array_agg(DISTINCT p.permission_code) as permissions
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.role_id
      LEFT JOIN role_permissions rp ON r.role_id = rp.role_id
      LEFT JOIN permissions p ON rp.permission_id = p.permission_id
      WHERE u.user_id = $1 AND u.is_active = true
      GROUP BY u.user_id, u.email, u.first_name, u.last_name, u.phone, 
               u.role_id, u.hospital_id, u.email_verified, u.is_active, 
               r.role_name
    `;

    const result = await query(sql, [userId]);
    return result.rows[0] || null;
  }
}
