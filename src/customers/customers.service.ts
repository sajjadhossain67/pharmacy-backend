import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Customer } from './entities/customer.entity';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { QueryCustomerDto } from './dto/query-customer.dto';
import { paginate } from '../common/dto/pagination.dto';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private customerRepository: Repository<Customer>,
  ) {}

  async findAll(query: QueryCustomerDto) {
    const { search, customer_type, page = 1, limit = 20 } = query;

    const qb = this.customerRepository
      .createQueryBuilder('customer')
      .where('customer.is_active = :active', { active: true });

    if (search) {
      qb.andWhere(
        '(LOWER(customer.name) LIKE :search OR LOWER(customer.display_name) LIKE :search OR customer.phone LIKE :search OR LOWER(customer.email) LIKE :search)',
        { search: `%${search.toLowerCase()}%` },
      );
    }

    if (customer_type) {
      qb.andWhere('customer.customer_type = :customer_type', { customer_type });
    }

    qb.orderBy('customer.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, page, limit);
  }

  async findOne(id: string): Promise<Customer> {
    const customer = await this.customerRepository.findOne({
      where: { id, is_active: true },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID ${id} not found`);
    }

    return customer;
  }

  async create(createCustomerDto: CreateCustomerDto): Promise<Customer> {
    const existing = await this.customerRepository.findOne({
      where: { phone: createCustomerDto.phone },
    });
    if (existing) {
      throw new ConflictException(`Phone number ${createCustomerDto.phone} is already registered`);
    }

    if (createCustomerDto.email) {
      const emailExists = await this.customerRepository.findOne({
        where: { email: createCustomerDto.email },
      });
      if (emailExists) {
        throw new ConflictException(`Email ${createCustomerDto.email} is already registered`);
      }
    }

    const customer = this.customerRepository.create(createCustomerDto);
    return this.customerRepository.save(customer);
  }

  async update(id: string, updateCustomerDto: UpdateCustomerDto): Promise<Customer> {
    const customer = await this.findOne(id);

    if (updateCustomerDto.phone && updateCustomerDto.phone !== customer.phone) {
      const existing = await this.customerRepository.findOne({
        where: { phone: updateCustomerDto.phone },
      });
      if (existing) {
        throw new ConflictException(`Phone number ${updateCustomerDto.phone} is already in use`);
      }
    }

    if (updateCustomerDto.email && updateCustomerDto.email !== customer.email) {
      const emailExists = await this.customerRepository.findOne({
        where: { email: updateCustomerDto.email },
      });
      if (emailExists) {
        throw new ConflictException(`Email ${updateCustomerDto.email} is already in use`);
      }
    }

    Object.assign(customer, updateCustomerDto);
    return this.customerRepository.save(customer);
  }

  async remove(id: string): Promise<void> {
    const customer = await this.findOne(id);
    customer.is_active = false;
    await this.customerRepository.save(customer);
  }
}
