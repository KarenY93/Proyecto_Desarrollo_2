import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { describe, beforeEach, it, expect } from 'vitest';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });

    it('should greet a custom name when provided and fall back on blank input', () => {
      expect(appService.getHello('Hotel Bahía')).toBe('Hello Hotel Bahía!');
      expect(appService.getHello('   ')).toBe('Hello World!');
      expect(appService.getHello()).toBe('Hello World!');
    });
  });
});
