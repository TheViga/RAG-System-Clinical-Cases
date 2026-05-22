import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSessionDto {
  @IsUUID('4', { message: 'documentId must be a UUID' })
  documentId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;
}
