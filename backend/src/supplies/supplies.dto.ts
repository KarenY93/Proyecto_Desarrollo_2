import { BadRequestException } from '@nestjs/common';

export interface UpdateSupplyItemDto {
  minStock?: number;
  unitPrice?: number;
}

export interface RestockDto {
  itemId: string;
  quantity: number;
}

export interface MinibarConsumptionDto {
  itemId: string;
  reservationId: string;
  quantity: number;
}

function bad(message: string): BadRequestException {
  return new BadRequestException(message);
}

function asRecord(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw bad('El cuerpo de la solicitud debe ser un objeto JSON.');
  }
  return body as Record<string, unknown>;
}

function readText(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw bad(`El campo "${key}" es obligatorio y debe ser un texto no vacío.`);
  }
  return value.trim();
}

function readNumber(
  obj: Record<string, unknown>,
  key: string,
  options: { required: boolean; integer: boolean; min: number },
): number | undefined {
  const value = obj[key];
  if (value === undefined) {
    if (options.required) {
      throw bad(`El campo "${key}" es obligatorio.`);
    }
    return undefined;
  }
  const valid =
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= options.min &&
    (!options.integer || Number.isInteger(value));
  if (!valid) {
    const kind = options.integer ? 'un entero' : 'un número';
    throw bad(
      `El campo "${key}" debe ser ${kind} mayor o igual a ${options.min}.`,
    );
  }
  return value as number;
}

export function parseUpdateSupplyItem(body: unknown): UpdateSupplyItemDto {
  const obj = asRecord(body);
  const patch: UpdateSupplyItemDto = {};
  const minStock = readNumber(obj, 'minStock', {
    required: false,
    integer: true,
    min: 0,
  });
  const unitPrice = readNumber(obj, 'unitPrice', {
    required: false,
    integer: false,
    min: 0,
  });
  if (minStock !== undefined) {
    patch.minStock = minStock;
  }
  if (unitPrice !== undefined) {
    patch.unitPrice = unitPrice;
  }
  if (Object.keys(patch).length === 0) {
    throw bad(
      'Debe enviar al menos un campo para actualizar (minStock o unitPrice).',
    );
  }
  return patch;
}

export function parseRestock(body: unknown): RestockDto {
  const obj = asRecord(body);
  return {
    itemId: readText(obj, 'itemId'),
    quantity: readNumber(obj, 'quantity', {
      required: true,
      integer: true,
      min: 1,
    }) as number,
  };
}

export function parseMinibarConsumption(body: unknown): MinibarConsumptionDto {
  const obj = asRecord(body);
  return {
    itemId: readText(obj, 'itemId'),
    reservationId: readText(obj, 'reservationId'),
    quantity: readNumber(obj, 'quantity', {
      required: true,
      integer: true,
      min: 1,
    }) as number,
  };
}
