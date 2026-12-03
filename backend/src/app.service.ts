import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(name?: string): string {
    const trimmed = name?.trim();
    if (trimmed) {
      return `Hello ${trimmed}!`;
    }
    return 'Hello World!';
  }
}
