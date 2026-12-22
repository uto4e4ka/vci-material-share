import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionLabels, dealActions, dealStatuses, hasReview } from '../src/market/deals.ts';

test('Действия берутся только с сервера, сохраняют порядок и не дублируются', () => {
  assert.deepEqual(dealActions([]), []);
  assert.deepEqual(dealActions(['cancel', 'unknown', 'accept', 'cancel', 'review', 'constructor']), ['cancel', 'accept']);
  assert.deepEqual(dealActions(['confirm', 'reject']), ['confirm', 'reject']);
  assert.equal(actionLabels.complete, 'Подтвердить получение');
});

test('Клиент различает отказ и отмену, ожидание и завершение', () => {
  assert.equal(dealStatuses.rejected, 'Отклонена');
  assert.equal(dealStatuses.cancelled, 'Отменена');
  assert.equal(dealStatuses.requested, 'Ждёт продавца');
  assert.equal(dealStatuses.completed, 'Завершена');
});

test('Отзыв второй стороны не мешает оставить собственный', () => {
  const reviews = [{ id: 'r', side: 'seller' as const, rating: 5, created_at: '2026-12-22' }];
  assert.equal(hasReview({ my_role: 'buyer', reviews }), false);
  assert.equal(hasReview({ my_role: 'seller', reviews }), true);
});
