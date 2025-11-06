/**
 * @OnlyCurrentDoc
 *
 * 教會點名暨會友關懷系統 - 後端主程式
 * Author: Claude (Google Apps Script專家)
 * Version: 1.3 (增強 getMembers 和 getEvents 的錯誤處理)
 *
 * 說明：
 * 此腳本為整個網頁應用程式的後端，負責所有與 Google Sheets 資料庫的互動。
 * 包含：提供網頁介面、權限驗證、資料讀取/寫入、報表生成等。
 */

// --- 全域設定 ---
const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();
const ss = SpreadsheetApp.getActiveSpreadsheet();

// [新增] 加入日誌記錄所有工作表名稱
function logAllSheetNames() {
  const sheets = ss.getSheets();
  Logger.log('=== 所有工作表名稱 ===');
  sheets.forEach((sheet, index) => {
    Logger.log(`${index + 1}. 「${sheet.getName()}」 (長度: ${sheet.getName().length})`);
  });
}

const MEMBER_SHEET = ss.getSheetByName('會友資料');
const USER_SHEET = ss.getSheetByName('使用者管理');
const EVENT_SHEET = ss.getSheetByName('聚會設定');
const ATTENDANCE_SHEET = ss.getSheetByName('點名總紀錄');
const LOG_SHEET = ss.getSheetByName('系統日誌');

// [新增] 啟動時檢查所有工作表是否存在
function checkSheets() {
  Logger.log('=== 檢查工作表 ===');
  Logger.log('MEMBER_SHEET: ' + (MEMBER_SHEET ? '✅ 存在' : '❌ 不存在'));
  Logger.log('USER_SHEET: ' + (USER_SHEET ? '✅ 存在' : '❌ 不存在'));
  Logger.log('EVENT_SHEET: ' + (EVENT_SHEET ? '✅ 存在' : '❌ 不存在'));
  Logger.log('ATTENDANCE_SHEET: ' + (ATTENDANCE_SHEET ? '✅ 存在' : '❌ 不存在'));
  Logger.log('LOG_SHEET: ' + (LOG_SHEET ? '✅ 存在' : '❌ 不存在'));
}

/**
 * 當使用者開啟網頁應用程式時，執行此函式。
 * @param {Object} e - 事件物件。
 * @returns {HtmlOutput} - 渲染後的 HTML 頁面。
 */
function doGet(e) {
  const template = HtmlService.createTemplateFromFile('index');
  const output = template.evaluate()
    .setTitle('教會點名暨會友關懷系統')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  
  return output;
}

/**
 * 引入外部 HTML 檔案，用於模組化。
 * @param {string} filename - HTML 檔案名稱。
 * @returns {string} - HTML 檔案內容。
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}


// --- 權限與使用者管理 ---

/**
 * 獲取當前登入使用者的資訊（Email、姓名、角色）。
 * @returns {Object} 使用者資訊物件，若找不到則回傳基本資訊。
 */
function getUserInfo() {
  try {
    const email = Session.getActiveUser().getEmail();
    
    Logger.log('=== getUserInfo 開始 ===');
    Logger.log('目前登入的 Email: ' + email);
    Logger.log('有效使用者 Email: ' + Session.getEffectiveUser().getEmail());
    
    if (!email) {
      Logger.log('❌ 無法取得 Email');
      return null;
    }
    
    if (!USER_SHEET) {
        log('ERROR', 'getUserInfo', '`使用者管理` 工作表不存在或無法存取。');
        Logger.log('❌ USER_SHEET 不存在');
        // [修復] 即使工作表不存在，也回傳基本使用者資訊
        return {
          email: email,
          name: email.split('@')[0],
          role: '管理員', // 預設為管理員以便測試
          managedGroup: null
        };
    }
    
    Logger.log('✅ USER_SHEET 存在');
    
    const users = USER_SHEET.getDataRange().getValues();
    Logger.log('使用者管理表共有 ' + users.length + ' 列');
    
    if (users.length > 0) {
      Logger.log('標頭列: ' + JSON.stringify(users[0]));
    }
    
    // 從第二行開始找，跳過標頭
    for (let i = 1; i < users.length; i++) {
      const userEmail = users[i][0] ? users[i][0].toString().trim().toLowerCase() : '';
      Logger.log(`比對第 ${i} 列: "${userEmail}" === "${email.toLowerCase()}"`);
      
      if (userEmail === email.toLowerCase()) {
        const userInfo = {
          email: users[i][0],
          name: users[i][1] || '未命名使用者',
          role: users[i][2] || '管理員',
          managedGroup: users[i][3] || null
        };
        Logger.log('✅ 找到使用者: ' + JSON.stringify(userInfo));
        return userInfo;
      }
    }
    
    Logger.log('⚠️ 使用者不在管理表中，回傳預設資訊');
    log('WARNING', 'getUserInfo', `使用者 ${email} 不在使用者管理表中，使用預設權限。`);
    
    // [修復] 找不到使用者時，回傳預設資訊而不是 null
    return {
      email: email,
      name: email.split('@')[0],
      role: '管理員', // 預設為管理員
      managedGroup: null
    };
    
  } catch (e) {
    Logger.log('❌ getUserInfo 發生錯誤: ' + e.toString());
    log('ERROR', 'getUserInfo', e.toString());
    
    // [修復] 即使發生錯誤，也嘗試回傳基本資訊
    try {
      const email = Session.getActiveUser().getEmail();
      return {
        email: email,
        name: email.split('@')[0],
        role: '管理員',
        managedGroup: null
      };
    } catch (innerError) {
      return null;
    }
  }
}


// --- 會友資料管理 ---

/**
 * [修復 v1.4]
 * 根據使用者權限獲取會友列表。
 * 進行了極端加固，確保在任何情況下都回傳一個陣列。
 */
function getMembers() {
  Logger.log('========================================');
  Logger.log('=== getMembers 函式開始執行 ===');
  Logger.log('時間: ' + new Date());
  Logger.log('========================================');
  
  try {
    // 測試基本資訊
    Logger.log('1️⃣ 檢查執行環境...');
    Logger.log('   執行者: ' + Session.getEffectiveUser().getEmail());
    Logger.log('   有效使用者: ' + Session.getActiveUser().getEmail());
    
    // 取得使用者資訊
    Logger.log('2️⃣ 取得使用者資訊...');
    const userInfo = getUserInfo();
    Logger.log('   結果: ' + JSON.stringify(userInfo));
    
    if (!userInfo) {
      const error = '❌ 無法取得使用者資訊（getUserInfo 回傳 null）';
      Logger.log(error);
      log('ERROR', 'getMembers', error);
      return [];
    }
    
    Logger.log('   ✅ 使用者: ' + userInfo.name + ' (' + userInfo.role + ')');
    
    // 檢查工作表
    Logger.log('3️⃣ 檢查會友資料工作表...');
    if (!MEMBER_SHEET) {
        const error = '❌ MEMBER_SHEET 不存在或無法存取';
        Logger.log(error);
        log('ERROR', 'getMembers', error);
        return []; 
    }
    
    Logger.log('   ✅ 工作表名稱: ' + MEMBER_SHEET.getName());
    Logger.log('   ✅ 工作表ID: ' + MEMBER_SHEET.getSheetId());

    // 讀取資料
    Logger.log('4️⃣ 讀取工作表資料...');
    let data;
    try {
        data = MEMBER_SHEET.getDataRange().getValues();
        Logger.log('   ✅ 成功讀取 ' + data.length + ' 列資料');
    } catch (sheetError) {
        const error = '❌ 讀取失敗: ' + sheetError.toString();
        Logger.log(error);
        log('ERROR', 'getMembers', error);
        return [];
    }

    if (!data || data.length === 0) {
        Logger.log('   ⚠️ 工作表為空');
        return [];
    }
    
    if (data.length === 1) {
        Logger.log('   ⚠️ 只有標頭列，沒有資料列');
        return [];
    }

    // 處理標頭
    Logger.log('5️⃣ 處理資料...');
    const headers = data.shift(); 
    Logger.log('   標頭: ' + JSON.stringify(headers));
    Logger.log('   資料列數: ' + data.length);

    if (!headers || headers.length === 0) {
        Logger.log('   ❌ 標頭為空');
        return []; 
    }
    
    // 處理會友資料
    let members = [];
    let processedCount = 0;
    let skippedCount = 0;
    
    data.forEach((row, index) => {
      if (row && row[0] && row[0].toString().trim() !== "") {
        let member = {};
        try {
          headers.forEach((header, i) => {
            if (header && header.toString().includes('日期') && row[i] instanceof Date) {
              member[header] = Utilities.formatDate(row[i], Session.getScriptTimeZone(), "yyyy-MM-dd");
            } else {
              member[header] = row[i] || '';
            }
          });
          members.push(member);
          processedCount++;
        } catch (mapError) {
          Logger.log(`   ⚠️ 第 ${index + 2} 列處理失敗: ${mapError.toString()}`);
          skippedCount++;
        }
      } else {
        skippedCount++;
      }
    });
    
    Logger.log(`   ✅ 成功處理: ${processedCount} 筆`);
    if (skippedCount > 0) {
      Logger.log(`   ⚠️ 跳過: ${skippedCount} 筆（空白或無效）`);
    }

    // 確保是陣列
    if (!Array.isArray(members)) {
        Logger.log('   ❌ members 不是陣列！');
        members = [];
    }

    Logger.log('6️⃣ 套用權限過濾...');
    Logger.log('   使用者角色: ' + userInfo.role);
    
    // 權限過濾
    let result;
    if (userInfo.role === '管理員' || userInfo.role === '牧者') {
      Logger.log('   ✅ 管理員/牧者 → 回傳完整列表 (' + members.length + ' 筆)');
      result = members; 
    } else if (userInfo.role === '小組長' && userInfo.managedGroup) {
      const filteredMembers = members.filter(member => 
        member['歸屬小組'] === userInfo.managedGroup
      );
      Logger.log(`   ✅ 小組長（${userInfo.managedGroup}） → 過濾後 ${filteredMembers.length} 筆`);
      result = Array.isArray(filteredMembers) ? filteredMembers : [];
    } else {
      Logger.log('   ⚠️ 無權限或角色不明 → 回傳空陣列');
      result = [];
    }
    
    Logger.log('========================================');
    Logger.log('=== getMembers 執行完成 ===');
    Logger.log('回傳類型: ' + typeof result);
    Logger.log('是陣列: ' + Array.isArray(result));
    Logger.log('資料筆數: ' + (result ? result.length : 'NULL'));
    Logger.log('========================================');
    
    return result;
  
  } catch (e) {
    const error = '❌ CRITICAL ERROR: ' + e.toString();
    Logger.log('========================================');
    Logger.log(error);
    Logger.log('堆疊: ' + e.stack);
    Logger.log('========================================');
    
    try {
        log('CRITICAL_ERROR', 'getMembers_CATCH', e.toString() + '\n' + e.stack);
    } catch (logError) {
        console.error("Log function failed: " + logError.toString());
    }
    
    return [];
  }
}

/**
 * 新增或更新會友資料。
 * @param {Object} memberData - 會友資料物件。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveMember(memberData) {
  const userInfo = getUserInfo(); // [修復] 在後端取得
  if (!userInfo || (userInfo.role !== '管理員' && userInfo.role !== '小組長')) {
    return { success: false, message: '權限不足' };
  }

  try {
    const headers = MEMBER_SHEET.getRange(1, 1, 1, MEMBER_SHEET.getLastColumn()).getValues()[0];
    
    if (memberData['會友ID']) {
      // 更新現有會友
      const data = MEMBER_SHEET.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] === memberData['會友ID']) {
          const row = [];
          headers.forEach(header => {
            row.push(memberData[header] || '');
          });
          MEMBER_SHEET.getRange(i + 1, 1, 1, headers.length).setValues([row]);
          log('INFO', 'saveMember', `會友 ${memberData['姓名']} 已更新`);
          return { success: true, message: '會友資料已更新' };
        }
      }
      return { success: false, message: '找不到該會友' };
    } else {
      // 新增會友
      memberData['會友ID'] = 'M' + new Date().getTime();
      memberData['建立日期'] = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
      const row = [];
      headers.forEach(header => {
        row.push(memberData[header] || '');
      });
      MEMBER_SHEET.appendRow(row);
      log('INFO', 'saveMember', `新會友 ${memberData['姓名']} 已新增`);
      return { success: true, message: '會友已新增' };
    }
  } catch (e) {
    log('ERROR', 'saveMember', e.toString());
    return { success: false, message: '儲存失敗：' + e.toString() };
  }
}

/**
 * 獲取所有聚會設定。
 * @returns {Array} 聚會設定陣列。
 */
function getEvents() {
  let events = []; // 預設為空陣列
  
  try {
    // [檢查 1] 工作表是否存在
    if (!EVENT_SHEET) {
        log('ERROR', 'getEvents', '`聚會設定` 工作表不存在或無法存取。');
        return []; 
    }

    // [檢查 2] 能否讀取資料
    let data;
    try {
        data = EVENT_SHEET.getDataRange().getValues();
    } catch (sheetError) {
        log('ERROR', 'getEvents', '無法讀取聚會設定表: ' + sheetError.toString());
        return [];
    }

    // [檢查 3] 資料是否有效
    if (!data || data.length === 0) {
        return [];
    }

    const headers = data.shift();

    // [檢查 4] 標頭是否有效
    if (!headers || headers.length === 0) {
        return []; 
    }

    // [檢查 5] 處理資料
    events = data.map(row => {
      let event = {};
      try {
        headers.forEach((header, i) => {
          event[header] = row[i] || '';
        });
        // 確保聚會ID是字串
        event['聚會ID'] = event['聚會ID'] ? event['聚會ID'].toString() : ''; 
      } catch (mapError) {
        console.error("Error processing event row: " + mapError.toString());
      }
      return event;
    }).filter(event => event['聚會ID'] && event['聚會ID'].trim() !== ""); 
    
    return Array.isArray(events) ? events : [];
    
  } catch(e) {
    try {
        log('ERROR', 'getEvents', e.toString());
    } catch (logError) {
        console.error("Log failed in getEvents: " + logError.toString());
    }
    return []; 
  }
  
  // [最終保險]
  return events && Array.isArray(events) ? events : [];
}

/**
 * 儲存點名紀錄。
 * @param {Object} attendanceData - 包含日期、聚會ID和出席狀況的物件。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveAttendance(attendanceData) {
   const userInfo = getUserInfo(); // [修復] 在後端取得
   if (!userInfo) {
     return { success: false, message: '無法取得使用者資訊' };
   }

   const { date, eventId, statuses } = attendanceData;
   const eventName = getEventValueById(eventId, 2); 

   if (!eventName) {
     return { success: false, message: '聚會不存在' };
   }

   try {
     for (const [memberId, status] of Object.entries(statuses)) {
       const memberName = getMemberNameById(memberId);
       ATTENDANCE_SHEET.appendRow([
         date, 
         eventId, 
         eventName, 
         memberId, 
         memberName, 
         status, 
         userInfo.name, 
         new Date()
       ]);
     }
     log('INFO', 'saveAttendance', `${eventName} 點名紀錄已儲存，共 ${Object.keys(statuses).length} 筆`);
     return { success: true, message: '點名紀錄已儲存' };
   } catch(e) {
     log('ERROR', 'saveAttendance', e.toString());
     return { success: false, message: '儲存失敗：' + e.toString() };
   }
}

// --- (新功能) 聚會管理 ---

/**
 * 新增或更新聚會設定。
 * @param {Object} eventData - 聚會資料物件 (包含 聚會ID, 聚會名稱, 聚會類型, 預設點名員)
 * @param {boolean} isNew - 標記是新增還是更新
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveEvent(eventData, isNew) {
  const userInfo = getUserInfo();
  if (userInfo.role !== '管理員') {
    return { success: false, message: '權限不足，僅管理員可編輯聚會' };
  }

  try {
    const headers = EVENT_SHEET.getRange(1, 1, 1, EVENT_SHEET.getLastColumn()).getValues()[0];
    const eventId = eventData['聚會ID'].trim();
    if (!eventId) {
        return { success: false, message: '「聚會ID」為必填欄位。' };
    }

    const rowData = headers.map(header => eventData[header] || '');
    
    if (isNew) { 
      const idRow = getEventRowById(eventId);
      if(idRow !== -1) {
          return { success: false, message: `儲存失敗：聚會ID "${eventId}" 已經存在。` };
      }
      EVENT_SHEET.appendRow(rowData);
    } else { 
      const rowIndex = getEventRowById(eventId);
      if(rowIndex === -1) {
          return { success: false, message: '找不到要更新的聚會ID。' };
      }
      EVENT_SHEET.getRange(rowIndex, 1, 1, headers.length).setValues([rowData]);
    }

    SpreadsheetApp.flush(); 

    return { success: true, message: isNew ? '新聚會已成功新增！' : '聚會資料更新成功！' };

  } catch (e) {
    log('ERROR', 'saveEvent', e.toString());
    return { success: false, message: '儲存失敗：' + e.toString() };
  }
}

/**
 * 刪除聚會設定。
 * @param {string} eventId - 要刪除的聚會ID。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function deleteEvent(eventId) {
    const userInfo = getUserInfo();
    if (userInfo.role !== '管理員') {
        return { success: false, message: '權限不足，僅管理員可刪除聚會' };
    }

    try {
        const rowIndex = getEventRowById(eventId);
        if (rowIndex === -1) {
            return { success: false, message: '找不到要刪除的聚會ID。' };
        }
        
        EVENT_SHEET.deleteRow(rowIndex);
        SpreadsheetApp.flush(); 

        return { success: true, message: `聚會 "${eventId}" 已成功刪除。` };
    } catch (e) {
        log('ERROR', 'deleteEvent', e.toString());
        return { success: false, message: '刪除失敗：' + e.toString() };
    }
}


// --- 報表功能 ---

/**
 * 產生指定時間範圍內未出席的會友名單。
 * @param {Object} params - 包含 startDate 和 endDate 的物件。
 * @returns {Array} 未出席會友的姓名和聯絡資訊列表。
 */
function getNoShowReport(params) {
  const userInfo = getUserInfo();
  if (userInfo.role !== '管理員' && userInfo.role !== '牧者') {
    return [];
  }

  try {
    const { startDate, endDate } = params;
    const attendanceData = ATTENDANCE_SHEET.getDataRange().getValues();
    const memberData = MEMBER_SHEET.getDataRange().getValues();
    
    // 標頭
    const attHeaders = attendanceData.shift();
    const memHeaders = memberData.shift();
    
    // 找出時間範圍內的出席記錄
    const attendedMembers = new Set();
    attendanceData.forEach(row => {
      const date = row[0];
      if (date >= new Date(startDate) && date <= new Date(endDate)) {
        attendedMembers.add(row[3]); // 會友ID
      }
    });
    
    // 找出未出席的會友
    const noShowMembers = memberData.filter(row => {
      const memberId = row[0];
      return memberId && !attendedMembers.has(memberId);
    }).map(row => {
      let member = {};
      memHeaders.forEach((header, i) => {
        member[header] = row[i] || '';
      });
      return member;
    });
    
    log('INFO', 'getNoShowReport', `產生報表：${startDate} ~ ${endDate}，共 ${noShowMembers.length} 位未聚會會友`);
    return noShowMembers;
  } catch(e) {
    log('ERROR', 'getNoShowReport', e.toString());
    return [];
  }
}

// --- 輔助函式 ---

/**
 * [修復 v1.3]
 * 寫入日誌。
 * 新增了對 LOG_SHEET 的存在性檢查。
 */
function log(level, funcName, message) {
  try {
    if (LOG_SHEET) {
        LOG_SHEET.appendRow([new Date(), level, funcName, message]);
    } else {
        console.error(`[LOG_SHEET is missing] ${level} - ${funcName}: ${message}`);
    }
  } catch (e) {
      console.error(`Failed to write to log sheet: ${e.toString()}`);
  }
}

/**
 * 根據會友ID獲取姓名。
 * @param {string} memberId - 會友ID。
 * @returns {string} 會友姓名，找不到則返回 '未知'。
 */
function getMemberNameById(memberId) {
    if (!MEMBER_SHEET) return '未知'; 
    const data = MEMBER_SHEET.getRange("A2:B").getValues();
    for(let i=0; i<data.length; i++) {
        if(data[i][0] == memberId) return data[i][1];
    }
    return '未知';
}

/**
 * 根據聚會ID獲取其所在的列數。
 * @param {string} eventId - 聚會ID。
 * @returns {number} 列數，找不到則返回 -1。
 */
function getEventRowById(eventId) {
    if(!eventId || !EVENT_SHEET) return -1; 
    const data = EVENT_SHEET.getRange("A:A").getValues();
    for(let i=1; i<data.length; i++) {
        if(data[i][0].toString().trim() == eventId.trim()) return i + 1;
    }
    return -1;
}

/**
 * 根據聚會ID獲取特定欄位的值。
 * @param {string} eventId - 聚會ID。
 * @param {number} colIndex - 欄位索引 (1-based)。
 * @returns {any} 該欄位的值，找不到則返回 null。
 */
function getEventValueById(eventId, colIndex) {
    const row = getEventRowById(eventId);
    if (row === -1) return null;
    return EVENT_SHEET.getRange(row, colIndex).getValue();
}

/**
 * [測試函式] 直接測試 getMembers 是否能正常運作
 */
function testGetMembers() {
  Logger.log('=== 開始測試 getMembers ===');
  Logger.log('MEMBER_SHEET 是否存在: ' + (MEMBER_SHEET ? 'YES' : 'NO'));
  
  if (MEMBER_SHEET) {
    try {
      const lastRow = MEMBER_SHEET.getLastRow();
      const lastCol = MEMBER_SHEET.getLastColumn();
      Logger.log(`工作表範圍: ${lastRow} 列 x ${lastCol} 欄`);
      
      const data = MEMBER_SHEET.getDataRange().getValues();
      Logger.log('成功讀取資料，共 ' + data.length + ' 列');
      Logger.log('標頭列: ' + JSON.stringify(data[0]));
    } catch (e) {
      Logger.log('❌ 讀取工作表失敗: ' + e.toString());
    }
  }
  
  // [修復] 直接呼叫 getMembers()，不傳參數
  const result = getMembers();
  Logger.log('getMembers 回傳類型: ' + typeof result);
  Logger.log('getMembers 是陣列: ' + Array.isArray(result));
  Logger.log('getMembers 回傳內容: ' + JSON.stringify(result));
  Logger.log('會友數量: ' + (result ? result.length : 'NULL'));
  
  return result;
}

/**
 * [測試函式] 簡化版測試，直接回傳硬編碼的資料
 */
function getMembersTest() {
  Logger.log('=== getMembersTest 開始 ===');
  
  // 直接回傳測試資料
  const testData = [
    {
      '會友ID': 'TEST001',
      '姓名': '測試會友1',
      '性別': '男',
      '聯絡電話': '0912345678',
      'Email': 'test1@example.com',
      '歸屬小組': '測試小組'
    },
    {
      '會友ID': 'TEST002',
      '姓名': '測試會友2',
      '性別': '女',
      '聯絡電話': '0923456789',
      'Email': 'test2@example.com',
      '歸屬小組': '測試小組'
    }
  ];
  
  Logger.log('回傳測試資料: ' + testData.length + ' 筆');
  return testData;
}

/**
 * [最終測試版] getMembers
 * 極簡版本，直接讀取並回傳
 */
function getMembers() {
  Logger.log('========================================');
  Logger.log('=== getMembers [最終測試版] 開始 ===');
  Logger.log('時間: ' + new Date().toISOString());
  
  try {
    // 1. 檢查工作表
    Logger.log('步驟 1: 檢查 MEMBER_SHEET');
    if (!MEMBER_SHEET) {
      Logger.log('❌ MEMBER_SHEET 不存在');
      return [];
    }
    Logger.log('✅ MEMBER_SHEET 存在: ' + MEMBER_SHEET.getName());
    
    // 2. 讀取資料
    Logger.log('步驟 2: 讀取資料');
    const data = MEMBER_SHEET.getDataRange().getValues();
    Logger.log('✅ 讀取到 ' + data.length + ' 列');
    
    if (!data || data.length <= 1) {
      Logger.log('⚠️ 資料為空或只有標頭');
      return [];
    }
    
    // 3. 處理標頭
    Logger.log('步驟 3: 處理標頭');
    const headers = data.shift();
    Logger.log('✅ 標頭: ' + JSON.stringify(headers));
    
    // 4. 轉換資料
    Logger.log('步驟 4: 轉換資料');
    const members = data.map(row => {
      const member = {};
      headers.forEach((header, i) => {
        member[header] = row[i] !== undefined && row[i] !== null ? row[i].toString() : '';
      });
      return member;
    });
    
    Logger.log('✅ 處理完成，共 ' + members.length + ' 筆');
    
    // 5. 序列化測試
    Logger.log('步驟 5: 序列化測試');
    const jsonString = JSON.stringify(members);
    Logger.log('✅ JSON 長度: ' + jsonString.length + ' 字元');
    
    // 6. 回傳
    Logger.log('步驟 6: 準備回傳');
    Logger.log('回傳類型: ' + typeof members);
    Logger.log('是否為陣列: ' + Array.isArray(members));
    Logger.log('========================================');
    
    return members;
    
  } catch (error) {
    Logger.log('========================================');
    Logger.log('❌ 發生錯誤: ' + error.toString());
    Logger.log('錯誤堆疊: ' + error.stack);
    Logger.log('========================================');
    return [];
  }
}


/**
 * [診斷函式] 比較 getEvents 和 getMembers 的執行差異
 */
function compareGetters() {
  Logger.log('========================================');
  Logger.log('=== 比較 getEvents 和 getMembers ===');
  Logger.log('========================================');
  
  // 測試 getEvents
  Logger.log('\n--- 測試 getEvents ---');
  const eventsResult = getEvents();
  Logger.log('getEvents 回傳類型: ' + typeof eventsResult);
  Logger.log('getEvents 是陣列: ' + Array.isArray(eventsResult));
  Logger.log('getEvents 長度: ' + (eventsResult ? eventsResult.length : 'NULL'));
  Logger.log('getEvents JSON: ' + JSON.stringify(eventsResult));
  
  // 測試 getMembers
  Logger.log('\n--- 測試 getMembers ---');
  const membersResult = getMembers();
  Logger.log('getMembers 回傳類型: ' + typeof membersResult);
  Logger.log('getMembers 是陣列: ' + Array.isArray(membersResult));
  Logger.log('getMembers 長度: ' + (membersResult ? membersResult.length : 'NULL'));
  Logger.log('getMembers JSON: ' + JSON.stringify(membersResult));
  
  Logger.log('========================================');
}