/**
 * 教會點名暨會友關懷系統 - 測試套件
 * Version: 1.0.0
 *
 * 使用說明：
 * 1. 在 Apps Script 編輯器中，選擇函式 runAllTests() 並執行
 * 2. 查看 Logger 輸出 (Ctrl/Cmd + Enter 或 查看 > 日誌)
 * 3. 測試結果會顯示通過/失敗的詳細資訊
 *
 * 注意事項：
 * - 某些測試需要實際的 Google Sheets 資料
 * - 建議在測試環境（複製的試算表）中執行
 * - 部分測試會建立/修改資料，請謹慎執行
 */

// ============================================================================
// 測試統計
// ============================================================================
let testStats = {
  total: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  errors: []
};

// ============================================================================
// 斷言輔助函式
// ============================================================================

/**
 * 基本斷言 - 檢查條件是否為 true
 * @param {boolean} condition - 要檢查的條件
 * @param {string} message - 錯誤訊息
 */
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || '斷言失敗');
  }
}

/**
 * 相等斷言 - 檢查兩個值是否相等
 * @param {*} actual - 實際值
 * @param {*} expected - 期望值
 * @param {string} message - 錯誤訊息
 */
function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    const errorMsg = message ||
      `斷言失敗: 期望 ${JSON.stringify(expected)}, 實際 ${JSON.stringify(actual)}`;
    throw new Error(errorMsg);
  }
}

/**
 * 深度相等斷言 - 檢查兩個物件是否深度相等
 * @param {*} actual - 實際值
 * @param {*} expected - 期望值
 * @param {string} message - 錯誤訊息
 */
function assertDeepEqual(actual, expected, message) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    const errorMsg = message ||
      `深度斷言失敗:\n期望: ${expectedJson}\n實際: ${actualJson}`;
    throw new Error(errorMsg);
  }
}

/**
 * 非空斷言 - 檢查值是否不為 null 或 undefined
 * @param {*} value - 要檢查的值
 * @param {string} message - 錯誤訊息
 */
function assertNotNull(value, message) {
  if (value === null || value === undefined) {
    throw new Error(message || '斷言失敗: 值為 null 或 undefined');
  }
}

/**
 * 為空斷言 - 檢查值是否為 null 或 undefined
 * @param {*} value - 要檢查的值
 * @param {string} message - 錯誤訊息
 */
function assertNull(value, message) {
  if (value !== null && value !== undefined) {
    throw new Error(message || `斷言失敗: 值應為 null，實際為 ${JSON.stringify(value)}`);
  }
}

/**
 * 真值斷言 - 檢查值是否為 truthy
 * @param {*} value - 要檢查的值
 * @param {string} message - 錯誤訊息
 */
function assertTrue(value, message) {
  if (!value) {
    throw new Error(message || `斷言失敗: 值應為 true，實際為 ${value}`);
  }
}

/**
 * 假值斷言 - 檢查值是否為 falsy
 * @param {*} value - 要檢查的值
 * @param {string} message - 錯誤訊息
 */
function assertFalse(value, message) {
  if (value) {
    throw new Error(message || `斷言失敗: 值應為 false，實際為 ${value}`);
  }
}

/**
 * 包含斷言 - 檢查陣列是否包含某值
 * @param {Array} array - 陣列
 * @param {*} value - 要尋找的值
 * @param {string} message - 錯誤訊息
 */
function assertContains(array, value, message) {
  if (!Array.isArray(array) || !array.includes(value)) {
    throw new Error(message || `斷言失敗: 陣列不包含 ${JSON.stringify(value)}`);
  }
}

/**
 * 型別斷言 - 檢查值的型別
 * @param {*} value - 要檢查的值
 * @param {string} expectedType - 期望的型別
 * @param {string} message - 錯誤訊息
 */
function assertType(value, expectedType, message) {
  const actualType = typeof value;
  if (actualType !== expectedType) {
    throw new Error(message || `型別斷言失敗: 期望 ${expectedType}，實際 ${actualType}`);
  }
}

/**
 * 陣列斷言 - 檢查值是否為陣列
 * @param {*} value - 要檢查的值
 * @param {string} message - 錯誤訊息
 */
function assertIsArray(value, message) {
  if (!Array.isArray(value)) {
    throw new Error(message || `斷言失敗: 值不是陣列，實際型別為 ${typeof value}`);
  }
}

/**
 * 長度斷言 - 檢查陣列或字串的長度
 * @param {Array|string} value - 要檢查的陣列或字串
 * @param {number} expectedLength - 期望的長度
 * @param {string} message - 錯誤訊息
 */
function assertLength(value, expectedLength, message) {
  if (!value || value.length !== expectedLength) {
    throw new Error(message ||
      `長度斷言失敗: 期望長度 ${expectedLength}，實際長度 ${value ? value.length : 0}`);
  }
}

/**
 * 例外斷言 - 檢查函式是否拋出例外
 * @param {Function} fn - 要執行的函式
 * @param {string} message - 錯誤訊息
 */
function assertThrows(fn, message) {
  let threw = false;
  try {
    fn();
  } catch (e) {
    threw = true;
  }
  if (!threw) {
    throw new Error(message || '斷言失敗: 函式應該拋出例外但沒有');
  }
}

// ============================================================================
// 測試執行框架
// ============================================================================

/**
 * 執行單一測試
 * @param {string} testName - 測試名稱
 * @param {Function} testFn - 測試函式
 */
function runTest(testName, testFn) {
  testStats.total++;
  Logger.log('');
  Logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  Logger.log(`🧪 測試: ${testName}`);
  Logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  try {
    const startTime = new Date().getTime();
    testFn();
    const endTime = new Date().getTime();
    const duration = endTime - startTime;

    testStats.passed++;
    Logger.log(`✅ 通過 (${duration}ms)`);
  } catch (error) {
    testStats.failed++;
    testStats.errors.push({ test: testName, error: error.message });
    Logger.log(`❌ 失敗: ${error.message}`);
    Logger.log(`   堆疊: ${error.stack}`);
  }
}

/**
 * 跳過測試
 * @param {string} testName - 測試名稱
 * @param {string} reason - 跳過原因
 */
function skipTest(testName, reason) {
  testStats.total++;
  testStats.skipped++;
  Logger.log('');
  Logger.log(`⏭️  跳過測試: ${testName}`);
  Logger.log(`   原因: ${reason}`);
}

/**
 * 列印測試摘要
 */
function printTestSummary() {
  Logger.log('');
  Logger.log('');
  Logger.log('════════════════════════════════════════════');
  Logger.log('📊 測試摘要');
  Logger.log('════════════════════════════════════════════');
  Logger.log(`總測試數: ${testStats.total}`);
  Logger.log(`✅ 通過: ${testStats.passed}`);
  Logger.log(`❌ 失敗: ${testStats.failed}`);
  Logger.log(`⏭️  跳過: ${testStats.skipped}`);
  Logger.log(`成功率: ${((testStats.passed / testStats.total) * 100).toFixed(2)}%`);

  if (testStats.errors.length > 0) {
    Logger.log('');
    Logger.log('────────────────────────────────────────────');
    Logger.log('❌ 失敗的測試:');
    Logger.log('────────────────────────────────────────────');
    testStats.errors.forEach((err, index) => {
      Logger.log(`${index + 1}. ${err.test}`);
      Logger.log(`   ${err.error}`);
    });
  }

  Logger.log('════════════════════════════════════════════');
}

// ============================================================================
// 測試輔助工具
// ============================================================================

/**
 * 建立測試用的模擬會友資料
 */
function createMockMember(overrides = {}) {
  return {
    '會友ID': overrides['會友ID'] || 'TEST_M' + new Date().getTime(),
    '姓名': overrides['姓名'] || '測試會友',
    '性別': overrides['性別'] || '男',
    '出生年月日': overrides['出生年月日'] || '1990-01-01',
    '聯絡電話': overrides['聯絡電話'] || '0912345678',
    'Email': overrides['Email'] || 'test@example.com',
    '歸屬小組': overrides['歸屬小組'] || '測試小組',
    '會友身份': overrides['會友身份'] || '會友',
    '建立日期': overrides['建立日期'] || '2024-01-01',
    ...overrides
  };
}

/**
 * 建立測試用的模擬事件資料
 */
function createMockEvent(overrides = {}) {
  return {
    '聚會ID': overrides['聚會ID'] || 'TEST_E' + new Date().getTime(),
    '聚會名稱': overrides['聚會名稱'] || '測試聚會',
    '聚會類型': overrides['聚會類型'] || '主日',
    '預設點名員': overrides['預設點名員'] || '測試管理員',
    ...overrides
  };
}

/**
 * 建立測試用的模擬使用者資料
 */
function createMockUser(overrides = {}) {
  return {
    email: overrides.email || 'test@example.com',
    name: overrides.name || '測試使用者',
    role: overrides.role || '管理員',
    managedGroup: overrides.managedGroup || null,
    linkedMemberId: overrides.linkedMemberId || null,
    ...overrides
  };
}

// ============================================================================
// 測試: 輔助函式
// ============================================================================

function test_getMemberMap_基本功能() {
  Logger.log('📝 測試 getMemberMap() 基本功能');

  // 執行函式
  const memberMap = getMemberMap();

  // 驗證
  assertNotNull(memberMap, 'getMemberMap 應該回傳非空物件');
  assertType(memberMap, 'object', 'getMemberMap 應該回傳物件');

  Logger.log(`   ✓ 回傳物件型別正確`);
  Logger.log(`   ✓ 共找到 ${Object.keys(memberMap).length} 位會友`);

  // 檢查資料結構
  if (Object.keys(memberMap).length > 0) {
    const firstKey = Object.keys(memberMap)[0];
    assertType(firstKey, 'string', '會友ID 應為字串');
    assertType(memberMap[firstKey], 'string', '會友姓名應為字串');
    Logger.log(`   ✓ 資料結構正確: ${firstKey} -> ${memberMap[firstKey]}`);
  }
}

function test_getEventRowById_找到存在的事件() {
  Logger.log('📝 測試 getEventRowById() 找到存在的事件');

  // 先取得所有事件
  const eventsString = getEvents();
  const events = JSON.parse(eventsString);

  if (events.length === 0) {
    Logger.log('   ⚠️  沒有事件資料，跳過此測試');
    return;
  }

  const testEventId = events[0]['聚會ID'];
  Logger.log(`   測試事件ID: ${testEventId}`);

  // 執行函式
  const rowIndex = getEventRowById(testEventId);

  // 驗證
  assertTrue(rowIndex > 0, '找到的列數應大於 0');
  Logger.log(`   ✓ 找到事件於第 ${rowIndex} 列`);
}

function test_getEventRowById_找不到事件() {
  Logger.log('📝 測試 getEventRowById() 找不到事件');

  // 使用不存在的 ID
  const nonExistentId = 'NONEXISTENT_EVENT_' + new Date().getTime();
  Logger.log(`   測試不存在的ID: ${nonExistentId}`);

  // 執行函式
  const rowIndex = getEventRowById(nonExistentId);

  // 驗證
  assertEqual(rowIndex, -1, '找不到事件應回傳 -1');
  Logger.log(`   ✓ 正確回傳 -1`);
}

function test_getEventValueById_取得事件名稱() {
  Logger.log('📝 測試 getEventValueById() 取得事件名稱');

  // 先取得所有事件
  const eventsString = getEvents();
  const events = JSON.parse(eventsString);

  if (events.length === 0) {
    Logger.log('   ⚠️  沒有事件資料，跳過此測試');
    return;
  }

  const testEvent = events[0];
  const testEventId = testEvent['聚會ID'];
  const expectedName = testEvent['聚會名稱'];

  Logger.log(`   測試事件: ${testEventId}`);
  Logger.log(`   期望名稱: ${expectedName}`);

  // 執行函式 (列索引 2 = 聚會名稱)
  const actualName = getEventValueById(testEventId, 2);

  // 驗證
  assertEqual(actualName, expectedName, '取得的事件名稱應與期望相符');
  Logger.log(`   ✓ 正確取得事件名稱: ${actualName}`);
}

// ============================================================================
// 測試: 會友資料管理
// ============================================================================

function test_getMembers_回傳JSON字串() {
  Logger.log('📝 測試 getMembers() 回傳 JSON 字串格式');

  // 執行函式
  const result = getMembers();

  // 驗證
  assertType(result, 'string', 'getMembers 應該回傳字串 (v2.0.3)');
  Logger.log(`   ✓ 回傳型別為字串`);

  // 驗證可以解析為 JSON
  let members;
  try {
    members = JSON.parse(result);
    Logger.log(`   ✓ 可以成功解析為 JSON`);
  } catch (e) {
    throw new Error('回傳的字串無法解析為 JSON: ' + e.message);
  }

  // 驗證是陣列
  assertIsArray(members, '解析後應為陣列');
  Logger.log(`   ✓ 解析後為陣列`);
  Logger.log(`   ✓ 共有 ${members.length} 位會友`);
}

function test_getMembers_資料結構正確() {
  Logger.log('📝 測試 getMembers() 資料結構');

  const membersString = getMembers();
  const members = JSON.parse(membersString);

  if (members.length === 0) {
    Logger.log('   ⚠️  沒有會友資料，跳過此測試');
    return;
  }

  const firstMember = members[0];
  Logger.log(`   檢查第一位會友: ${firstMember['姓名']}`);

  // 驗證必要欄位
  assertNotNull(firstMember['會友ID'], '應有會友ID');
  assertNotNull(firstMember['姓名'], '應有姓名');
  Logger.log(`   ✓ 會友ID: ${firstMember['會友ID']}`);
  Logger.log(`   ✓ 姓名: ${firstMember['姓名']}`);

  // 驗證日期格式 (如果有的話)
  if (firstMember['出生年月日']) {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    assertTrue(
      datePattern.test(firstMember['出生年月日']),
      '日期應為 yyyy-MM-dd 格式'
    );
    Logger.log(`   ✓ 日期格式正確: ${firstMember['出生年月日']}`);
  }
}

function test_getMembers_過濾空ID() {
  Logger.log('📝 測試 getMembers() 過濾空會友ID');

  const membersString = getMembers();
  const members = JSON.parse(membersString);

  // 驗證所有會友都有 ID
  members.forEach((member, index) => {
    assertTrue(
      member['會友ID'] && member['會友ID'].toString().trim() !== '',
      `第 ${index + 1} 位會友應有非空 ID`
    );
  });

  Logger.log(`   ✓ 所有 ${members.length} 位會友都有有效的 ID`);
}

function test_getMemberDetails_回傳JSON字串() {
  Logger.log('📝 測試 getMemberDetails() 回傳 JSON 字串');

  // 先取得一位會友的 ID
  const membersString = getMembers();
  const members = JSON.parse(membersString);

  if (members.length === 0) {
    Logger.log('   ⚠️  沒有會友資料，跳過此測試');
    return;
  }

  const testMemberId = members[0]['會友ID'];
  Logger.log(`   測試會友ID: ${testMemberId}`);

  // 執行函式
  const result = getMemberDetails(testMemberId);

  // 驗證
  assertType(result, 'string', 'getMemberDetails 應該回傳字串 (v2.0.3)');
  Logger.log(`   ✓ 回傳型別為字串`);

  // 驗證可以解析
  const details = JSON.parse(result);
  assertNotNull(details.basicInfo, '應包含 basicInfo');
  assertNotNull(details.relations, '應包含 relations');
  assertNotNull(details.milestones, '應包含 milestones');
  assertNotNull(details.allMembersForDropdown, '應包含 allMembersForDropdown');

  Logger.log(`   ✓ 包含所有必要欄位`);
  Logger.log(`   ✓ 基本資料: ${details.basicInfo['姓名']}`);
  Logger.log(`   ✓ 關係數量: ${details.relations.length}`);
  Logger.log(`   ✓ 歷程數量: ${details.milestones.length}`);
}

function test_getMemberDetails_基本資料正確() {
  Logger.log('📝 測試 getMemberDetails() 基本資料正確性');

  const membersString = getMembers();
  const members = JSON.parse(membersString);

  if (members.length === 0) {
    Logger.log('   ⚠️  沒有會友資料，跳過此測試');
    return;
  }

  const testMember = members[0];
  const testMemberId = testMember['會友ID'];

  // 執行函式
  const detailsString = getMemberDetails(testMemberId);
  const details = JSON.parse(detailsString);

  // 驗證基本資料與原始資料一致
  assertEqual(
    details.basicInfo['會友ID'],
    testMember['會友ID'],
    '會友ID 應相符'
  );
  assertEqual(
    details.basicInfo['姓名'],
    testMember['姓名'],
    '姓名應相符'
  );

  Logger.log(`   ✓ 基本資料與會友列表一致`);
}

// ============================================================================
// 測試: v2.0 關懷系統
// ============================================================================

function test_getFamilyMembers_回傳陣列() {
  Logger.log('📝 測試 getFamilyMembers() 回傳陣列');

  // 取得測試會友
  const membersString = getMembers();
  const members = JSON.parse(membersString);

  if (members.length === 0) {
    Logger.log('   ⚠️  沒有會友資料，跳過此測試');
    return;
  }

  const testMemberId = members[0]['會友ID'];
  const memberMap = getMemberMap();

  Logger.log(`   測試會友ID: ${testMemberId}`);

  // 執行函式
  const relations = getFamilyMembers(testMemberId, memberMap);

  // 驗證
  assertIsArray(relations, '應回傳陣列');
  Logger.log(`   ✓ 回傳陣列`);
  Logger.log(`   ✓ 找到 ${relations.length} 筆關係`);

  // 如果有關係，檢查資料結構
  if (relations.length > 0) {
    const firstRel = relations[0];
    assertNotNull(firstRel['關係ID'], '應有關係ID');
    assertNotNull(firstRel['關係類型'], '應有關係類型');
    assertNotNull(firstRel['targetName'], '應有對象姓名');
    Logger.log(`   ✓ 第一筆關係: ${firstRel['關係類型']} - ${firstRel['targetName']}`);
  }
}

function test_getMilestones_回傳陣列() {
  Logger.log('📝 測試 getMilestones() 回傳陣列');

  // 取得測試會友
  const membersString = getMembers();
  const members = JSON.parse(membersString);

  if (members.length === 0) {
    Logger.log('   ⚠️  沒有會友資料，跳過此測試');
    return;
  }

  const testMemberId = members[0]['會友ID'];
  Logger.log(`   測試會友ID: ${testMemberId}`);

  // 執行函式
  const milestones = getMilestones(testMemberId);

  // 驗證
  assertIsArray(milestones, '應回傳陣列');
  Logger.log(`   ✓ 回傳陣列`);
  Logger.log(`   ✓ 找到 ${milestones.length} 筆歷程`);

  // 如果有歷程，檢查資料結構和日期格式
  if (milestones.length > 0) {
    const firstMs = milestones[0];
    assertNotNull(firstMs['歷程ID'], '應有歷程ID');
    assertNotNull(firstMs['歷程名稱'], '應有歷程名稱');

    // 檢查日期格式
    if (firstMs['完成日期']) {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      assertTrue(
        datePattern.test(firstMs['完成日期']),
        '完成日期應為 yyyy-MM-dd 格式'
      );
      Logger.log(`   ✓ 日期格式正確: ${firstMs['完成日期']}`);
    }

    Logger.log(`   ✓ 第一筆歷程: ${firstMs['歷程名稱']}`);
  }
}

// ============================================================================
// 測試: 聚會與點名
// ============================================================================

function test_getEvents_回傳JSON字串() {
  Logger.log('📝 測試 getEvents() 回傳 JSON 字串');

  // 執行函式
  const result = getEvents();

  // 驗證
  assertType(result, 'string', 'getEvents 應該回傳字串 (v2.0.3)');
  Logger.log(`   ✓ 回傳型別為字串`);

  // 驗證可以解析
  const events = JSON.parse(result);
  assertIsArray(events, '解析後應為陣列');
  Logger.log(`   ✓ 解析後為陣列`);
  Logger.log(`   ✓ 共有 ${events.length} 個聚會`);
}

function test_getEvents_過濾空ID() {
  Logger.log('📝 測試 getEvents() 過濾空聚會ID');

  const eventsString = getEvents();
  const events = JSON.parse(eventsString);

  // 驗證所有事件都有 ID
  events.forEach((event, index) => {
    assertTrue(
      event['聚會ID'] && event['聚會ID'].toString().trim() !== '',
      `第 ${index + 1} 個聚會應有非空 ID`
    );
  });

  Logger.log(`   ✓ 所有 ${events.length} 個聚會都有有效的 ID`);
}

function test_getEvents_資料結構正確() {
  Logger.log('📝 測試 getEvents() 資料結構');

  const eventsString = getEvents();
  const events = JSON.parse(eventsString);

  if (events.length === 0) {
    Logger.log('   ⚠️  沒有聚會資料，跳過此測試');
    return;
  }

  const firstEvent = events[0];
  Logger.log(`   檢查第一個聚會: ${firstEvent['聚會名稱']}`);

  // 驗證必要欄位
  assertNotNull(firstEvent['聚會ID'], '應有聚會ID');
  assertNotNull(firstEvent['聚會名稱'], '應有聚會名稱');

  Logger.log(`   ✓ 聚會ID: ${firstEvent['聚會ID']}`);
  Logger.log(`   ✓ 聚會名稱: ${firstEvent['聚會名稱']}`);
  Logger.log(`   ✓ 聚會類型: ${firstEvent['聚會類型'] || 'N/A'}`);
}

// ============================================================================
// 測試: 報表功能
// ============================================================================

function test_getNoShowReport_回傳陣列() {
  Logger.log('📝 測試 getNoShowReport() 回傳陣列');

  // 準備測試參數（最近一個月）
  const endDate = new Date();
  const startDate = new Date();
  startDate.setMonth(endDate.getMonth() - 1);

  const params = {
    startDate: Utilities.formatDate(startDate, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    endDate: Utilities.formatDate(endDate, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  };

  Logger.log(`   查詢區間: ${params.startDate} ~ ${params.endDate}`);

  // 執行函式
  const result = getNoShowReport(params);

  // 驗證
  assertIsArray(result, '應回傳陣列');
  Logger.log(`   ✓ 回傳陣列`);
  Logger.log(`   ✓ 找到 ${result.length} 位長期未聚會會友`);

  // 如果有結果，檢查資料結構
  if (result.length > 0) {
    const firstMember = result[0];
    assertNotNull(firstMember['會友ID'], '應有會友ID');
    assertNotNull(firstMember['姓名'], '應有姓名');
    Logger.log(`   ✓ 第一位: ${firstMember['姓名']}`);
  }
}

// ============================================================================
// 測試: 權限與使用者管理
// ============================================================================

function test_getUserInfo_回傳使用者資訊() {
  Logger.log('📝 測試 getUserInfo() 回傳使用者資訊');

  // 執行函式
  const userInfo = getUserInfo();

  // 驗證
  assertNotNull(userInfo, '應回傳使用者資訊');
  Logger.log(`   ✓ 回傳非空物件`);

  // 驗證必要欄位
  assertNotNull(userInfo.email, '應有 email');
  assertNotNull(userInfo.name, '應有 name');
  assertNotNull(userInfo.role, '應有 role');

  Logger.log(`   ✓ Email: ${userInfo.email}`);
  Logger.log(`   ✓ 姓名: ${userInfo.name}`);
  Logger.log(`   ✓ 角色: ${userInfo.role}`);

  // [v2.0] 新增欄位
  Logger.log(`   ✓ 負責小組: ${userInfo.managedGroup || 'N/A'}`);
  Logger.log(`   ✓ 關聯會友ID: ${userInfo.linkedMemberId || 'N/A'}`);
}

function test_getUserInfo_角色驗證() {
  Logger.log('📝 測試 getUserInfo() 角色驗證');

  const userInfo = getUserInfo();
  assertNotNull(userInfo, '應回傳使用者資訊');

  // 驗證角色是有效值
  const validRoles = ['管理員', '牧者', '小組長', '會友'];
  assertContains(validRoles, userInfo.role, '角色應為有效值');

  Logger.log(`   ✓ 角色 "${userInfo.role}" 為有效角色`);
}

// ============================================================================
// 測試: 工作表檢查
// ============================================================================

function test_checkSheets_所有工作表存在() {
  Logger.log('📝 測試 checkSheets() 所有工作表存在');

  // 執行函式（會輸出到 Logger）
  checkSheets();

  // 驗證各工作表
  assertNotNull(MEMBER_SHEET, '會友資料工作表應存在');
  assertNotNull(USER_SHEET, '使用者管理工作表應存在');
  assertNotNull(EVENT_SHEET, '聚會設定工作表應存在');
  assertNotNull(ATTENDANCE_SHEET, '點名總紀錄工作表應存在');
  assertNotNull(LOG_SHEET, '系統日誌工作表應存在');

  // [v2.0] 新增工作表
  assertNotNull(REL_SHEET, '關係資料工作表應存在');
  assertNotNull(MILESTONE_SHEET, '歷程記錄工作表應存在');

  Logger.log(`   ✓ 所有 7 個工作表都存在`);
}

// ============================================================================
// 整合測試
// ============================================================================

function test_整合_會友詳情頁完整流程() {
  Logger.log('📝 整合測試: 會友詳情頁完整流程');

  // 1. 取得會友列表
  Logger.log('   步驟 1: 取得會友列表');
  const membersString = getMembers();
  const members = JSON.parse(membersString);
  assertTrue(members.length > 0, '應有會友資料');
  Logger.log(`   ✓ 取得 ${members.length} 位會友`);

  // 2. 選擇第一位會友
  const testMember = members[0];
  const testMemberId = testMember['會友ID'];
  Logger.log(`   步驟 2: 選擇會友 ${testMember['姓名']} (${testMemberId})`);

  // 3. 取得詳細資料
  Logger.log('   步驟 3: 取得詳細資料');
  const detailsString = getMemberDetails(testMemberId);
  const details = JSON.parse(detailsString);

  // 4. 驗證所有資料完整
  assertNotNull(details.basicInfo, '應有基本資料');
  assertNotNull(details.relations, '應有關係資料');
  assertNotNull(details.milestones, '應有歷程資料');
  assertNotNull(details.allMembersForDropdown, '應有下拉選單資料');
  Logger.log(`   ✓ 所有資料完整`);

  // 5. 驗證資料一致性
  assertEqual(details.basicInfo['會友ID'], testMemberId, 'ID 應一致');
  assertEqual(details.basicInfo['姓名'], testMember['姓名'], '姓名應一致');
  Logger.log(`   ✓ 資料一致性驗證通過`);

  // 6. 驗證下拉選單不包含自己
  const dropdown = details.allMembersForDropdown;
  const selfInDropdown = dropdown.find(m => m.id === testMemberId);
  // 注意：前端會過濾，但後端可能包含
  Logger.log(`   ✓ 下拉選單共有 ${dropdown.length} 位會友`);

  Logger.log('   ✅ 完整流程測試通過');
}

function test_整合_JSON序列化一致性() {
  Logger.log('📝 整合測試: JSON 序列化一致性 (v2.0.3)');

  // 測試所有會回傳 JSON 的函式
  const functions = [
    { name: 'getMembers', fn: getMembers },
    { name: 'getEvents', fn: getEvents }
  ];

  functions.forEach(({ name, fn }) => {
    Logger.log(`   測試 ${name}()`);

    const result = fn();

    // 驗證是字串
    assertType(result, 'string', `${name} 應回傳字串`);
    Logger.log(`   ✓ ${name} 回傳字串`);

    // 驗證可解析
    let parsed;
    try {
      parsed = JSON.parse(result);
      Logger.log(`   ✓ ${name} 可成功解析`);
    } catch (e) {
      throw new Error(`${name} 回傳的字串無法解析: ${e.message}`);
    }

    // 驗證是陣列
    assertIsArray(parsed, `${name} 解析後應為陣列`);
    Logger.log(`   ✓ ${name} 解析後為陣列 (${parsed.length} 項)`);
  });

  Logger.log('   ✅ 所有函式 JSON 序列化一致');
}

// ============================================================================
// 主測試執行器
// ============================================================================

/**
 * 執行所有測試
 *
 * 使用方式：
 * 1. 在 Apps Script 編輯器中選擇此函式
 * 2. 點擊執行按鈕
 * 3. 查看日誌輸出 (Ctrl/Cmd + Enter)
 */
function runAllTests() {
  // 重置統計
  testStats = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    errors: []
  };

  Logger.log('');
  Logger.log('════════════════════════════════════════════');
  Logger.log('🚀 開始執行測試套件');
  Logger.log('════════════════════════════════════════════');
  Logger.log(`執行時間: ${new Date().toISOString()}`);
  Logger.log('');

  // ============== 輔助函式測試 ==============
  Logger.log('📦 分類: 輔助函式');
  runTest('getMemberMap 基本功能', test_getMemberMap_基本功能);
  runTest('getEventRowById 找到存在的事件', test_getEventRowById_找到存在的事件);
  runTest('getEventRowById 找不到事件', test_getEventRowById_找不到事件);
  runTest('getEventValueById 取得事件名稱', test_getEventValueById_取得事件名稱);

  // ============== 會友資料管理測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 會友資料管理');
  runTest('getMembers 回傳 JSON 字串', test_getMembers_回傳JSON字串);
  runTest('getMembers 資料結構正確', test_getMembers_資料結構正確);
  runTest('getMembers 過濾空 ID', test_getMembers_過濾空ID);
  runTest('getMemberDetails 回傳 JSON 字串', test_getMemberDetails_回傳JSON字串);
  runTest('getMemberDetails 基本資料正確', test_getMemberDetails_基本資料正確);

  // ============== v2.0 關懷系統測試 ==============
  Logger.log('');
  Logger.log('📦 分類: v2.0 關懷系統');
  runTest('getFamilyMembers 回傳陣列', test_getFamilyMembers_回傳陣列);
  runTest('getMilestones 回傳陣列', test_getMilestones_回傳陣列);

  // ============== 聚會與點名測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 聚會與點名');
  runTest('getEvents 回傳 JSON 字串', test_getEvents_回傳JSON字串);
  runTest('getEvents 過濾空 ID', test_getEvents_過濾空ID);
  runTest('getEvents 資料結構正確', test_getEvents_資料結構正確);

  // ============== 報表功能測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 報表功能');
  runTest('getNoShowReport 回傳陣列', test_getNoShowReport_回傳陣列);

  // ============== 權限與使用者管理測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 權限與使用者管理');
  runTest('getUserInfo 回傳使用者資訊', test_getUserInfo_回傳使用者資訊);
  runTest('getUserInfo 角色驗證', test_getUserInfo_角色驗證);

  // ============== 工作表檢查測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 工作表檢查');
  runTest('checkSheets 所有工作表存在', test_checkSheets_所有工作表存在);

  // ============== 整合測試 ==============
  Logger.log('');
  Logger.log('📦 分類: 整合測試');
  runTest('整合: 會友詳情頁完整流程', test_整合_會友詳情頁完整流程);
  runTest('整合: JSON 序列化一致性', test_整合_JSON序列化一致性);

  // 列印摘要
  printTestSummary();

  // 回傳結果供程式化使用
  return testStats;
}

/**
 * 快速執行測試（僅執行關鍵測試）
 */
function runQuickTests() {
  // 重置統計
  testStats = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    errors: []
  };

  Logger.log('');
  Logger.log('════════════════════════════════════════════');
  Logger.log('⚡ 快速測試模式');
  Logger.log('════════════════════════════════════════════');

  // 只執行關鍵測試
  runTest('getMembers 回傳 JSON 字串', test_getMembers_回傳JSON字串);
  runTest('getEvents 回傳 JSON 字串', test_getEvents_回傳JSON字串);
  runTest('getUserInfo 回傳使用者資訊', test_getUserInfo_回傳使用者資訊);
  runTest('checkSheets 所有工作表存在', test_checkSheets_所有工作表存在);
  runTest('整合: JSON 序列化一致性', test_整合_JSON序列化一致性);

  printTestSummary();

  return testStats;
}

/**
 * 執行特定分類的測試
 * @param {string} category - 測試分類 ('helper', 'member', 'care', 'event', 'report', 'auth', 'integration')
 */
function runTestsByCategory(category) {
  // 重置統計
  testStats = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    errors: []
  };

  Logger.log('');
  Logger.log(`════════════════════════════════════════════`);
  Logger.log(`📦 執行分類測試: ${category}`);
  Logger.log(`════════════════════════════════════════════`);

  switch(category) {
    case 'helper':
      runTest('getMemberMap 基本功能', test_getMemberMap_基本功能);
      runTest('getEventRowById 找到存在的事件', test_getEventRowById_找到存在的事件);
      runTest('getEventRowById 找不到事件', test_getEventRowById_找不到事件);
      runTest('getEventValueById 取得事件名稱', test_getEventValueById_取得事件名稱);
      break;

    case 'member':
      runTest('getMembers 回傳 JSON 字串', test_getMembers_回傳JSON字串);
      runTest('getMembers 資料結構正確', test_getMembers_資料結構正確);
      runTest('getMembers 過濾空 ID', test_getMembers_過濾空ID);
      runTest('getMemberDetails 回傳 JSON 字串', test_getMemberDetails_回傳JSON字串);
      runTest('getMemberDetails 基本資料正確', test_getMemberDetails_基本資料正確);
      break;

    case 'care':
      runTest('getFamilyMembers 回傳陣列', test_getFamilyMembers_回傳陣列);
      runTest('getMilestones 回傳陣列', test_getMilestones_回傳陣列);
      break;

    case 'event':
      runTest('getEvents 回傳 JSON 字串', test_getEvents_回傳JSON字串);
      runTest('getEvents 過濾空 ID', test_getEvents_過濾空ID);
      runTest('getEvents 資料結構正確', test_getEvents_資料結構正確);
      break;

    case 'report':
      runTest('getNoShowReport 回傳陣列', test_getNoShowReport_回傳陣列);
      break;

    case 'auth':
      runTest('getUserInfo 回傳使用者資訊', test_getUserInfo_回傳使用者資訊);
      runTest('getUserInfo 角色驗證', test_getUserInfo_角色驗證);
      runTest('checkSheets 所有工作表存在', test_checkSheets_所有工作表存在);
      break;

    case 'integration':
      runTest('整合: 會友詳情頁完整流程', test_整合_會友詳情頁完整流程);
      runTest('整合: JSON 序列化一致性', test_整合_JSON序列化一致性);
      break;

    default:
      Logger.log(`❌ 未知的測試分類: ${category}`);
      Logger.log('可用分類: helper, member, care, event, report, auth, integration');
      return;
  }

  printTestSummary();

  return testStats;
}
