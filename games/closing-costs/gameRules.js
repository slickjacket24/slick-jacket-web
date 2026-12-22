// Small run-state transitions are kept pure so the close, fail, switch and empty-run
// paths can be smoke-checked without starting a renderer or physics world.
export function createRun() {
  return {
    day: 0,
    commission: 0,
    sales: [],
    outcomes: [],
    soldByHouse: {},
    processedSales: new Set(),
    completedDays: new Set(),
    memories: [],
    collectedSigns: new Set(),
    finished: false,
  };
}

export function commitSale(run, { day, clientId, houseId, price }) {
  const transaction = `${day}:${clientId}`;
  if (run.finished || day !== run.day || run.processedSales.has(transaction) || run.soldByHouse[houseId]) {
    return null;
  }
  const commission = Math.round(price * 0.03);
  const sale = { day, clientId, houseId, price, commission };
  run.processedSales.add(transaction);
  run.soldByHouse[houseId] = sale;
  run.sales.push(sale);
  run.commission += commission;
  return sale;
}

export function completeDay(run, day, outcome) {
  if (run.finished || day !== run.day || run.completedDays.has(day)) {
    return false;
  }
  run.completedDays.add(day);
  run.outcomes[day] = outcome;
  run.day += 1;
  return true;
}

export function recordHouseSwitch(run, { day, clientId, fromHouseId, toHouseId, reason }) {
  if (run.finished || day !== run.day || fromHouseId === toHouseId) {
    return null;
  }
  const memory = { day, clientId, fromHouseId, toHouseId, houseId: fromHouseId, reason, delivered: false };
  run.memories.push(memory);
  return memory;
}

export function finishRun(run) {
  if (run.day < 3) {
    return false;
  }
  run.finished = true;
  return true;
}

export function runTransitionSmokeTests() {
  const expect = (condition, message) => {
    if (!condition) throw new Error(`Closing Costs scenario check failed: ${message}`);
  };

  const sale = createRun();
  const receipt = commitSale(sale, { day: 0, clientId: 'vic', houseId: 'ranch', price: 180000 });
  expect(receipt?.commission === 5400 && sale.commission === 5400, 'a completed sale pays 3% commission');
  expect(commitSale(sale, { day: 0, clientId: 'vic', houseId: 'ranch', price: 180000 }) === null, 'a sale cannot pay twice');

  const failed = createRun();
  expect(completeDay(failed, 0, { clientId: 'marg', houseId: 'bungalow', status: 'failed' }), 'a failed deal advances the day');
  expect(failed.day === 1 && !failed.soldByHouse.bungalow && failed.commission === 0, 'a failed deal leaves the house available and pays nothing');

  const switched = createRun();
  const memory = recordHouseSwitch(switched, { day: 0, clientId: 'vic', fromHouseId: 'ranch', toHouseId: 'bungalow', reason: 'narrow entry' });
  expect(memory?.toHouseId === 'bungalow' && memory?.houseId === 'ranch' && !switched.soldByHouse.ranch && switched.day === 0, 'a house switch keeps the same day, records the observed house, and leaves the old listing open');

  const empty = createRun();
  for (let day = 0; day < 3; day++) {
    expect(completeDay(empty, day, { clientId: `client-${day}`, status: 'walked' }), 'each no-sale day advances once');
  }
  expect(finishRun(empty) && empty.commission === 0 && empty.sales.length === 0, 'three no-sale clients still reach a zero-commission ending');
  return true;
}
