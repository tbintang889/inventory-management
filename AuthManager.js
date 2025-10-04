const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

const JWT_SECRET = 'inventory_jwt_secret_2025'; // In production, use environment variable
const JWT_EXPIRES_IN = '24h';

class AuthManager {
    constructor() {
        this.dbConfig = {
            host: 'localhost',
            user: 'root',
            password: '', // Sesuaikan dengan password MySQL Anda
            database: 'inventory_db'
        };
        this.connection = null;
        this.init();
    }

    async init() {
        try {
            this.connection = await mysql.createConnection(this.dbConfig);
            console.log('✅ AuthManager connected to database');
        } catch (error) {
            console.error('❌ AuthManager database connection failed:', error.message);
        }
    }

    // Generate JWT Token
    generateToken(user) {
        const payload = {
            id: user.id,
            username: user.username,
            role: user.role,
            email: user.email
        };
        return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    }

    // Verify JWT Token
    verifyToken(token) {
        try {
            return jwt.verify(token, JWT_SECRET);
        } catch (error) {
            throw new Error('Invalid or expired token');
        }
    }

    // Hash Password
    async hashPassword(password) {
        const saltRounds = 10;
        return await bcrypt.hash(password, saltRounds);
    }

    // Compare Password
    async comparePassword(password, hashedPassword) {
        return await bcrypt.compare(password, hashedPassword);
    }

    // User Registration
    async register(userData) {
        const { username, email, password, role = 'staff' } = userData;

        try {
            // Check if user already exists
            const [existingUsers] = await this.connection.execute(
                'SELECT id FROM users WHERE username = ? OR email = ?',
                [username, email]
            );

            if (existingUsers.length > 0) {
                throw new Error('Username or email already exists');
            }

            // Hash password
            const hashedPassword = await this.hashPassword(password);

            // Insert new user
            const [result] = await this.connection.execute(
                'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
                [username, email, hashedPassword, role]
            );

            const newUser = {
                id: result.insertId,
                username,
                email,
                role
            };

            // Generate token
            const token = this.generateToken(newUser);

            return {
                user: newUser,
                token
            };
        } catch (error) {
            throw new Error(`Registration failed: ${error.message}`);
        }
    }

    // User Login
    async login(credentials) {
        const { username, password } = credentials;

        try {
            // Find user
            const [users] = await this.connection.execute(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );

            if (users.length === 0) {
                throw new Error('Invalid credentials');
            }

            const user = users[0];

            // Verify password
            const isValidPassword = await this.comparePassword(password, user.password);
            if (!isValidPassword) {
                throw new Error('Invalid credentials');
            }

            // Generate token
            const token = this.generateToken(user);

            // Remove password from user object
            const { password: _, ...userWithoutPassword } = user;

            return {
                user: userWithoutPassword,
                token
            };
        } catch (error) {
            throw new Error(`Login failed: ${error.message}`);
        }
    }

    // Middleware untuk verify token
    async authenticateToken(req) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

        if (!token) {
            throw new Error('Access token required');
        }

        return this.verifyToken(token);
    }

    // Check role permissions
    checkPermission(user, requiredRole) {
        const roleHierarchy = {
            'staff': 1,
            'manager': 2,
            'admin': 3
        };

        const userLevel = roleHierarchy[user.role];
        const requiredLevel = roleHierarchy[requiredRole];

        if (!userLevel || !requiredLevel) {
            return false;
        }

        return userLevel >= requiredLevel;
    }
}

module.exports = AuthManager;