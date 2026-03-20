import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { QueryPaymentDto } from './dto/query-payment.dto';
import { paginate } from '../common/dto/pagination.dto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
  ) {}

  async findAll(query: QueryPaymentDto) {
    const { payment_method, status, date_from, date_to, page = 1, limit = 20 } = query;

    const qb = this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.order', 'order');

    if (payment_method) {
      qb.andWhere('payment.payment_method = :payment_method', { payment_method });
    }

    if (status) {
      qb.andWhere('payment.status = :status', { status });
    }

    if (date_from) {
      qb.andWhere('payment.created_at >= :date_from', { date_from });
    }

    if (date_to) {
      qb.andWhere('payment.created_at <= :date_to', {
        date_to: `${date_to}T23:59:59`,
      });
    }

    qb.orderBy('payment.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, page, limit);
  }

  async findOne(id: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id },
      relations: ['order'],
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return payment;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    // Verify the order exists
    const order = await this.orderRepository.findOne({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException(`Order with ID ${orderId} not found`);
    }

    return this.paymentRepository.find({
      where: { order_id: orderId },
      order: { created_at: 'DESC' },
    });
  }

  async create(createPaymentDto: CreatePaymentDto): Promise<Payment> {
    const order = await this.orderRepository.findOne({
      where: { id: createPaymentDto.order_id },
    });

    if (!order) {
      throw new NotFoundException(`Order with ID ${createPaymentDto.order_id} not found`);
    }

    if (order.status !== OrderStatus.CONFIRMED) {
      throw new BadRequestException(
        'Payment can only be processed for confirmed orders',
      );
    }

    const orderTotal = Number(order.total);
    const inputAmount = Number(createPaymentDto.input_amount);

    // Business logic: calculate paid, return, due amounts
    const paid_amount = Math.min(inputAmount, orderTotal);
    const return_amount = Math.max(0, inputAmount - orderTotal);
    const due_amount = Math.max(0, orderTotal - inputAmount);
    const status =
      due_amount === 0 ? PaymentStatus.COMPLETED : PaymentStatus.PENDING;

    const payment = this.paymentRepository.create({
      order_id: createPaymentDto.order_id,
      payment_method: createPaymentDto.payment_method as any,
      input_amount: inputAmount,
      paid_amount: +paid_amount.toFixed(2),
      return_amount: +return_amount.toFixed(2),
      due_amount: +due_amount.toFixed(2),
      status,
    });

    return this.paymentRepository.save(payment);
  }
}
