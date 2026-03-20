import { IsUUID, IsEnum, IsNumber, Min } from 'class-validator';

export class CreatePaymentDto {
  @IsUUID()
  order_id: string;

  @IsEnum(['cash', 'bank_card', 'mfs'])
  payment_method: string;

  @IsNumber()
  @Min(0)
  input_amount: number;
}
