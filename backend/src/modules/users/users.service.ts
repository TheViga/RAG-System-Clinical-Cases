import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { User, UserRole } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  /** Create a user with bcrypt-hashed password. Throws 409 on duplicate email. */
  async create(input: {
    email: string;
    password: string;
    name: string;
    role?: UserRole;
  }): Promise<User> {
    const existing = await this.users.findOne({ where: { email: input.email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }
    const saltRounds = this.config.get<number>('auth.saltRounds', 12);
    const hash = await bcrypt.hash(input.password, saltRounds);
    const user = this.users.create({
      email: input.email,
      password: hash,
      name: input.name,
      role: input.role ?? 'student',
    });
    return this.users.save(user);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email } });
  }

  async findById(id: string): Promise<User> {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('User not found');
    return u;
  }

  async incrementQueryCount(id: string): Promise<void> {
    await this.users.increment({ id }, 'queryCount', 1);
  }

  /** Returns true if user can still make queries (within configured limit). */
  async canQuery(id: string): Promise<boolean> {
    const u = await this.findById(id);
    return u.queryCount < u.maxQueries;
  }
}
