const test = require('node:test');
const assert = require('node:assert/strict');

const users = require('../models/user');
const menu = require('../models/menuItems');
const locations = require('../models/location');
const { scopeLocations } = require('../utils/access');
const menuController = require('../controllers/menuItemsController');
const locationsController = require('../controllers/locationsController');

test('dining staff are limited to assigned locations when listing locations and menu items', async () => {
  const originalGetAssignedLocationIds = users.getAssignedLocationIds;
  const originalMenuList = menu.list;
  const originalLocationsList = locations.list;

  try {
    users.getAssignedLocationIds = async () => [2, 3];
    const staff = { userId: 7, role: 'dining_staff' };

    assert.deepEqual(await scopeLocations(staff), [2, 3]);
    assert.deepEqual(await scopeLocations(staff, 3), [3]);
    await assert.rejects(scopeLocations(staff, 4), { status: 403 });

    let menuFilters;
    menu.list = async (filters) => {
      menuFilters = filters;
      return [];
    };
    let menuError;
    await menuController.listMenuItems(
      { query: {}, user: staff },
      { json() {} },
      (error) => { menuError = error; },
    );
    assert.equal(menuError, undefined);
    assert.deepEqual(menuFilters.locationIds, [2, 3]);

    let locationsBody;
    locations.list = async () => [
      { location_id: 1, opening_time: '08:00:00', closing_time: '17:00:00' },
      { location_id: 2, opening_time: '08:00:00', closing_time: '17:00:00' },
      { location_id: 3, opening_time: '08:00:00', closing_time: '17:00:00' },
    ];
    await locationsController.listLocations(
      { user: staff },
      { json(value) { locationsBody = value; } },
      (error) => { throw error; },
    );
    assert.deepEqual(locationsBody.map((location) => location.location_id), [2, 3]);

    menu.list = originalMenuList;
    const calls = [];
    const conn = {
      async query(sql, params) {
        calls.push({ sql, params });
        return [[], []];
      },
    };
    await menu.list({ locationIds: [2, 3] }, conn);
    assert.match(calls[0].sql, /location_id IN \(\?\)/);
    assert.deepEqual(calls[0].params, [[2, 3]]);
    assert.deepEqual(await menu.list({ locationIds: [] }, conn), []);
    assert.equal(calls.length, 1);
  } finally {
    users.getAssignedLocationIds = originalGetAssignedLocationIds;
    menu.list = originalMenuList;
    locations.list = originalLocationsList;
  }
});
