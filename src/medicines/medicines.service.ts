import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Medicine } from './entities/medicine.entity';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { QueryMedicineDto } from './dto/query-medicine.dto';
import { paginate } from '../common/dto/pagination.dto';

@Injectable()
export class MedicinesService {
  constructor(
    @InjectRepository(Medicine)
    private medicineRepository: Repository<Medicine>,
  ) {}

  async findAll(query: QueryMedicineDto) {
    const { search, brand, category, stock_status, has_discount, page = 1, limit = 20 } = query;

    const qb = this.medicineRepository.createQueryBuilder('medicine')
      .where('medicine.is_active = :active', { active: true });

    if (search) {
      qb.andWhere(
        '(LOWER(medicine.name) LIKE :search OR LOWER(medicine.generic_name) LIKE :search OR medicine.barcode LIKE :search)',
        { search: `%${search.toLowerCase()}%` },
      );
    }

    if (brand) {
      qb.andWhere('LOWER(medicine.brand) LIKE :brand', { brand: `%${brand.toLowerCase()}%` });
    }

    if (category) {
      qb.andWhere('LOWER(medicine.category) LIKE :category', { category: `%${category.toLowerCase()}%` });
    }

    if (stock_status === 'in_stock') {
      qb.andWhere('medicine.stock_quantity > 0');
    } else if (stock_status === 'out_of_stock') {
      qb.andWhere('medicine.stock_quantity = 0');
    }

    if (has_discount === true) {
      qb.andWhere('(medicine.discount_percent > 0 OR medicine.discount_flat > 0)');
    }

    qb.orderBy('medicine.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, page, limit);
  }

  async findOne(id: string): Promise<Medicine> {
    const medicine = await this.medicineRepository.findOne({
      where: { id, is_active: true },
    });

    if (!medicine) {
      throw new NotFoundException(`Medicine with ID ${id} not found`);
    }

    return medicine;
  }

  async findByBarcode(barcode: string): Promise<Medicine> {
    const medicine = await this.medicineRepository.findOne({
      where: { barcode, is_active: true },
    });

    if (!medicine) {
      throw new NotFoundException(`Medicine with barcode ${barcode} not found`);
    }

    return medicine;
  }

  async create(createMedicineDto: CreateMedicineDto): Promise<Medicine> {
    if (createMedicineDto.barcode) {
      const existing = await this.medicineRepository.findOne({
        where: { barcode: createMedicineDto.barcode },
      });
      if (existing) {
        throw new ConflictException(`Barcode ${createMedicineDto.barcode} is already in use`);
      }
    }

    const medicine = this.medicineRepository.create(createMedicineDto);
    return this.medicineRepository.save(medicine);
  }

  async update(id: string, updateMedicineDto: UpdateMedicineDto): Promise<Medicine> {
    const medicine = await this.findOne(id);

    if (updateMedicineDto.barcode && updateMedicineDto.barcode !== medicine.barcode) {
      const existing = await this.medicineRepository.findOne({
        where: { barcode: updateMedicineDto.barcode },
      });
      if (existing) {
        throw new ConflictException(`Barcode ${updateMedicineDto.barcode} is already in use`);
      }
    }

    Object.assign(medicine, updateMedicineDto);
    return this.medicineRepository.save(medicine);
  }

  async remove(id: string): Promise<void> {
    const medicine = await this.findOne(id);
    medicine.is_active = false;
    await this.medicineRepository.save(medicine);
  }
}
