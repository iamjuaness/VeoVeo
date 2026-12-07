import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import User from '../users/user.model.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { hashToken, signAccessToken } from '../../core/config/jwt.js';

// Mock User model
vi.mock('../users/user.model.js', () => {
  const mockUserInstance = {
    _id: 'mock_user_id_999',
    name: 'Jane Doe',
    email: 'jane@example.com',
    password: 'hashed_password_123',
    selectedAvatar: 'avatar2',
    refreshToken: 'valid_refresh_token_xyz',
    save: vi.fn().mockImplementation(function (this: any) {
      return Promise.resolve(this);
    }),
  };

  return {
    default: {
      findOne: vi.fn(),
      create: vi.fn(),
      findById: vi.fn(),
      updateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
    },
    // If needed for instantiation
    User: vi.fn(),
  };
});

describe('Auth Controller Integration Tests', () => {
  const JWT_SECRET = 'test_secret_for_auth_integration_999';

  beforeAll(() => {
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.JWT_REFRESH_SECRET = JWT_SECRET;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(User.updateOne).mockResolvedValue({ modifiedCount: 1 } as any);
  });

  describe('POST /api/auth/register', () => {
    it('should return 400 if passwords do not match', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'password123',
          passwordConfirm: 'passwordXYZ',
          selectedAvatar: 'avatar2',
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors).toBeInstanceOf(Array);
      expect(response.body.errors[0].message).toBe("Passwords don't match");
    });

    it('should return 409 if email is already registered', async () => {
      // Mock existing user found
      vi.mocked(User.findOne).mockResolvedValueOnce({ email: 'jane@example.com' } as any);

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'password123',
          passwordConfirm: 'password123',
          selectedAvatar: 'avatar2',
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ message: 'Email already registered' });
      expect(User.findOne).toHaveBeenCalledWith({ email: 'jane@example.com' });
    });

    it('should register a new user successfully', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null);
      
      const mockSavedUser = {
        _id: 'mock_user_id_999',
        name: 'Jane Doe',
        email: 'jane@example.com',
        selectedAvatar: 'avatar2',
        refreshToken: '',
        save: vi.fn().mockResolvedValue(true),
      };
      
      vi.mocked(User.create).mockResolvedValueOnce(mockSavedUser as any);

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'password123',
          passwordConfirm: 'password123',
          selectedAvatar: 'avatar2',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.name).toBe('Jane Doe');
      expect(response.body.email).toBe('jane@example.com');
      expect(User.create).toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/login', () => {
    it('should return 401 if user does not exist', async () => {
      vi.mocked(User.findOne).mockResolvedValueOnce(null);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ message: 'Invalid credentials' });
    });

    it('should return 401 if password check fails', async () => {
      const mockHashedPassword = await bcrypt.hash('real_password', 10);
      const mockUser = {
        _id: 'mock_user_id_999',
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: mockHashedPassword,
        selectedAvatar: 'avatar2',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.mocked(User.findOne).mockResolvedValueOnce(mockUser as any);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'jane@example.com',
          password: 'wrong_password',
        });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ message: 'Invalid credentials' });
    });

    it('should log in successfully with correct credentials', async () => {
      const mockHashedPassword = await bcrypt.hash('real_password', 10);
      const mockUser = {
        _id: 'mock_user_id_999',
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: mockHashedPassword,
        selectedAvatar: 'avatar2',
        refreshToken: '',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.mocked(User.findOne).mockResolvedValueOnce(mockUser as any);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'jane@example.com',
          password: 'real_password',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.name).toBe('Jane Doe');
      expect(response.body.email).toBe('jane@example.com');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should return 400 if refreshToken is not provided', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: 'Refresh token is required' });
    });

    it('should return 403 if refresh token verification fails', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid_expired_or_fake_token' });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ message: 'Invalid or expired refresh token' });
    });

    it('should return 403 if user is not found or refresh token mismatch', async () => {
      const tokenPayload = { id: 'mock_user_id_999' };
      const validToken = jwt.sign(tokenPayload, JWT_SECRET);

      // User not found in DB
      vi.mocked(User.findById).mockResolvedValueOnce(null);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: validToken });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ message: 'Invalid refresh token' });
    });

    it('should rotate tokens and return 200 on valid refresh token', async () => {
      const tokenPayload = { id: 'mock_user_id_999' };
      const validToken = jwt.sign(tokenPayload, JWT_SECRET);

      const mockUser = {
        _id: 'mock_user_id_999',
        name: 'Jane Doe',
        email: 'jane@example.com',
        selectedAvatar: 'avatar2',
        refreshToken: validToken,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.mocked(User.findById).mockResolvedValueOnce(mockUser as any);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: validToken });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(User.updateOne).toHaveBeenCalled();
    });

    it('should accept a hashed session token and reject a second use (rotation)', async () => {
      const token = jwt.sign({ id: 'mock_user_id_999', jti: 'a' }, JWT_SECRET);
      const mockUser = { _id: 'mock_user_id_999', name: 'Jane', email: 'j@e.com', selectedAvatar: 'a', refreshTokens: [hashToken(token)] };
      vi.mocked(User.findById).mockResolvedValue(mockUser as any);

      const ok = await request(app).post('/api/auth/refresh').send({ refreshToken: token });
      expect(ok.status).toBe(200);

      // parallel refresh lost the race: filter no longer matches
      vi.mocked(User.updateOne).mockResolvedValueOnce({ modifiedCount: 0 } as any);
      const lost = await request(app).post('/api/auth/refresh').send({ refreshToken: token });
      expect(lost.status).toBe(403);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes only the given session', async () => {
      const token = jwt.sign({ id: 'mock_user_id_999' }, JWT_SECRET);
      const res = await request(app).post('/api/auth/logout').send({ refreshToken: token });
      expect(res.status).toBe(200);
      expect(User.updateOne).toHaveBeenCalledWith(
        { _id: 'mock_user_id_999' },
        { $pull: { refreshTokens: hashToken(token) } },
      );
    });
  });
  describe('POST /api/auth/change-password', () => {
    const auth = () => `Bearer ${signAccessToken({ id: 'mock_user_id_999', email: 'jane@example.com', name: 'Jane', avatar: 'a' })}`;
    const mockUser = async (plain: string) => {
      const password = await bcrypt.hash(plain, 4);
      vi.mocked(User.findById).mockReturnValue({ select: vi.fn().mockResolvedValue({ _id: 'mock_user_id_999', email: 'jane@example.com', password }) } as any);
    };

    it('rejects without access token', async () => {
      const res = await request(app).post('/api/auth/change-password').send({ currentPassword: 'old_pass_1', newPassword: 'new_pass_1' });
      expect(res.status).toBe(401);
    });

    it('rejects a wrong current password and changes nothing', async () => {
      await mockUser('old_pass_1');
      const res = await request(app).post('/api/auth/change-password').set('Authorization', auth())
        .send({ currentPassword: 'wrong_pass', newPassword: 'new_pass_1' });
      expect(res.status).toBe(400);
      expect(User.updateOne).not.toHaveBeenCalled();
    });

    it('updates the hash, keeps only this session and returns tokens', async () => {
      await mockUser('old_pass_1');
      const res = await request(app).post('/api/auth/change-password').set('Authorization', auth())
        .send({ currentPassword: 'old_pass_1', newPassword: 'new_pass_1' });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeTruthy();
      const update = (vi.mocked(User.updateOne).mock.calls[0] as any[])[1] as any;
      expect(await bcrypt.compare('new_pass_1', update.$set.password)).toBe(true);
      expect(update.$set.refreshTokens).toEqual([hashToken(res.body.refreshToken)]);
    });

    it('rejects a short new password', async () => {
      const res = await request(app).post('/api/auth/change-password').set('Authorization', auth())
        .send({ currentPassword: 'old_pass_1', newPassword: 'short' });
      expect(res.status).toBe(400);
    });
  });
});
