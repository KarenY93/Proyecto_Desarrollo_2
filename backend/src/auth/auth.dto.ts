import { BadRequestException } from '@nestjs/common';

export interface LoginDto {
  username: string;
  password: string;
}

export function parseLogin(body: unknown): LoginDto {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequestException('El cuerpo de la solicitud debe ser un objeto JSON.');
  }
  const obj = body as Record<string, unknown>;
  const username = obj['username'];
  const password = obj['password'];
  if (typeof username !== 'string' || username.trim() === '') {
    throw new BadRequestException('El campo "username" es obligatorio.');
  }
  if (typeof password !== 'string' || password === '') {
    throw new BadRequestException('El campo "password" es obligatorio.');
  }
  return { username: username.trim(), password };
}
