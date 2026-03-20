import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { format } from 'date-fns';
import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { QueryOrderDto } from './dto/query-order.dto';
import { paginate } from '../common/dto/pagination.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Medicine)
    private medicineRepository: Repository<Medicine>,
    private dataSource: DataSource,
  ) {}

  async findAll(query: QueryOrderDto) {
    const { status, date_from, date_to, customer_id, search, page = 1, limit = 20 } = query;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('items.medicine', 'medicine');

    if (status) {
      qb.andWhere('order.status = :status', { status });
    }

    if (date_from) {
      qb.andWhere('order.created_at >= :date_from', { date_from });
    }

    if (date_to) {
      qb.andWhere('order.created_at <= :date_to', { date_to: `${date_to}T23:59:59` });
    }

    if (customer_id) {
      qb.andWhere('order.customer_id = :customer_id', { customer_id });
    }

    if (search) {
      qb.andWhere('LOWER(order.order_number) LIKE :search', {
        search: `%${search.toLowerCase()}%`,
      });
    }

    qb.orderBy('order.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, page, limit);
  }

  async findOne(id: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: ['customer', 'items', 'items.medicine'],
    });

    if (!order) {
      throw new NotFoundException(`Order with ID ${id} not found`);
    }

    return order;
  }

  async create(createOrderDto: CreateOrderDto): Promise<Order> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Validate and fetch medicines
      const enrichedItems = await this.enrichOrderItems(createOrderDto.items);

      // Calculate totals
      const totals = this.calculateOrderTotals(enrichedItems, createOrderDto.adjustment ?? 0);

      // Generate order number (temp until confirmed)
      const tempOrderNumber = await this.generateOrderNumber();

      const order = queryRunner.manager.create(Order, {
        order_number: tempOrderNumber,
        customer_id: createOrderDto.customer_id ?? null,
        subtotal: totals.subtotal,
        discount_total: totals.discount_total,
        vat_total: totals.vat_total,
        adjustment: createOrderDto.adjustment ?? 0,
        total: totals.total,
        status: OrderStatus.DRAFT,
        notes: createOrderDto.notes,
      });

      const savedOrder = await queryRunner.manager.save(Order, order);

      const itemEntities = enrichedItems.map((item) =>
        queryRunner.manager.create(OrderItem, {
          order_id: savedOrder.id,
          medicine_id: item.medicine_id,
          unit: item.unit,
          price: item.price,
          quantity: item.quantity,
          discount_percent: item.discount_percent ?? 0,
          subtotal: item.lineSubtotal,
        }),
      );

      await queryRunner.manager.save(OrderItem, itemEntities);
      await queryRunner.commitTransaction();

      return this.findOne(savedOrder.id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async update(id: string, updateOrderDto: UpdateOrderDto): Promise<Order> {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.DRAFT) {
      throw new BadRequestException('Only draft orders can be updated');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      if (updateOrderDto.items) {
        // Remove existing items
        await queryRunner.manager.delete(OrderItem, { order_id: id });

        const enrichedItems = await this.enrichOrderItems(updateOrderDto.items);
        const adjustment = updateOrderDto.adjustment ?? order.adjustment ?? 0;
        const totals = this.calculateOrderTotals(enrichedItems, adjustment);

        await queryRunner.manager.update(Order, id, {
          customer_id: updateOrderDto.customer_id ?? order.customer_id,
          subtotal: totals.subtotal,
          discount_total: totals.discount_total,
          vat_total: totals.vat_total,
          adjustment,
          total: totals.total,
          notes: updateOrderDto.notes ?? order.notes,
        });

        const itemEntities = enrichedItems.map((item) =>
          queryRunner.manager.create(OrderItem, {
            order_id: id,
            medicine_id: item.medicine_id,
            unit: item.unit,
            price: item.price,
            quantity: item.quantity,
            discount_percent: item.discount_percent ?? 0,
            subtotal: item.lineSubtotal,
          }),
        );

        await queryRunner.manager.save(OrderItem, itemEntities);
      } else {
        const updateData: Partial<Order> = {};
        if (updateOrderDto.customer_id !== undefined) updateData.customer_id = updateOrderDto.customer_id;
        if (updateOrderDto.adjustment !== undefined) {
          updateData.adjustment = updateOrderDto.adjustment;
          updateData.total =
            +order.subtotal - +order.discount_total + +order.vat_total + updateOrderDto.adjustment;
        }
        if (updateOrderDto.notes !== undefined) updateData.notes = updateOrderDto.notes;
        await queryRunner.manager.update(Order, id, updateData);
      }

      await queryRunner.commitTransaction();
      return this.findOne(id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async confirm(id: string): Promise<Order> {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.DRAFT) {
      throw new BadRequestException('Only draft orders can be confirmed');
    }

    if (!order.items || order.items.length === 0) {
      throw new BadRequestException('Cannot confirm an order with no items');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Deduct stock for each item
      for (const item of order.items) {
        const medicine = await queryRunner.manager.findOne(Medicine, {
          where: { id: item.medicine_id },
        });

        if (!medicine || !medicine.is_active) {
          throw new BadRequestException(`Medicine ${item.medicine_id} not found`);
        }

        if (medicine.stock_quantity < item.quantity) {
          throw new BadRequestException(
            `Insufficient stock for ${medicine.name}. Available: ${medicine.stock_quantity}, Requested: ${item.quantity}`,
          );
        }

        await queryRunner.manager.decrement(
          Medicine,
          { id: item.medicine_id },
          'stock_quantity',
          item.quantity,
        );
      }

      await queryRunner.manager.update(Order, id, {
        status: OrderStatus.CONFIRMED,
      });

      await queryRunner.commitTransaction();
      return this.findOne(id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async return(id: string): Promise<Order> {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed orders can be returned');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Restore stock for each item
      for (const item of order.items) {
        await queryRunner.manager.increment(
          Medicine,
          { id: item.medicine_id },
          'stock_quantity',
          item.quantity,
        );
      }

      await queryRunner.manager.update(Order, id, {
        status: OrderStatus.RETURNED,
      });

      await queryRunner.commitTransaction();
      return this.findOne(id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async cancel(id: string): Promise<void> {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.DRAFT) {
      throw new BadRequestException('Only draft orders can be cancelled');
    }

    await this.orderRepository.update(id, { status: OrderStatus.CANCELLED });
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private async enrichOrderItems(items: CreateOrderDto['items']) {
    return Promise.all(
      items.map(async (item) => {
        const medicine = await this.medicineRepository.findOne({
          where: { id: item.medicine_id, is_active: true },
        });

        if (!medicine) {
          throw new NotFoundException(`Medicine with ID ${item.medicine_id} not found`);
        }

        const discountPct = item.discount_percent ?? 0;
        const lineTotal = item.price * item.quantity;
        const lineDiscount = (lineTotal * discountPct) / 100;
        const lineSubtotal = lineTotal - lineDiscount;

        return { ...item, medicine, lineSubtotal, discount_percent: discountPct };
      }),
    );
  }

  private calculateOrderTotals(
    enrichedItems: Awaited<ReturnType<typeof this.enrichOrderItems>>,
    adjustment: number,
  ) {
    let subtotal = 0;
    let discount_total = 0;
    let vat_total = 0;

    for (const item of enrichedItems) {
      const lineTotal = item.price * item.quantity;
      const lineDiscount = (lineTotal * item.discount_percent) / 100;
      const lineAfterDiscount = lineTotal - lineDiscount;
      const lineVat = (lineAfterDiscount * Number(item.medicine.vat_percent)) / 100;

      subtotal += lineTotal;
      discount_total += lineDiscount;
      vat_total += lineVat;
    }

    const total = subtotal - discount_total + vat_total + adjustment;

    return {
      subtotal: +subtotal.toFixed(2),
      discount_total: +discount_total.toFixed(2),
      vat_total: +vat_total.toFixed(2),
      total: +total.toFixed(2),
    };
  }

  private async generateOrderNumber(): Promise<string> {
    const today = format(new Date(), 'yyyyMMdd');
    const startOfDay = new Date(`${format(new Date(), 'yyyy-MM-dd')}T00:00:00`);
    const endOfDay = new Date(`${format(new Date(), 'yyyy-MM-dd')}T23:59:59`);

    const count = await this.orderRepository
      .createQueryBuilder('order')
      .where('order.created_at >= :startOfDay AND order.created_at <= :endOfDay', {
        startOfDay,
        endOfDay,
      })
      .getCount();

    const seq = String(count + 1).padStart(4, '0');
    return `ORD-${today}-${seq}`;
  }
}
