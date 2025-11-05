/**
 * @OnlyCurrentDoc
 *
 * 教會點名暨會友關懷系統 - 後端主程式
 * Author: Claude (Google Apps Script專家)
 * Version: 1.1 (新增聚會管理功能)
 *
 * 說明：
 * 此腳本為整個網頁應用程式的後端，負責所有與 Google Sheets 資料庫的互動。
 * 包含：提供網頁介面、權限驗證、資料讀取/寫入、報表生成等。
 */

// --- 全域設定 ---
const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();
const ss = SpreadsheetApp.getActiveSpreadsheet();
const MEMBER_SHEET = ss.getSheetByName('會友資料');
const USER_SHEET = ss.getSheetByName('使用者管理');
const EVENT_SHEET = ss.getSheetByName('聚會設定');
const ATTENDANCE_SHEET = ss.getSheetByName('點名總紀錄');
const LOG_SHEET = ss.getSheetByName('系統日誌');

/**
 * 當使用者開啟網頁應用程式時，執行此函式。
 * @param {Object} e - 事件物件。
 * @returns {HtmlOutput} - 渲染後的 HTML 頁面。
 */
function doGet(e) {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('教會點名暨會友關懷系統')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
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
 * @returns {Object} 使用者資訊物件，若找不到則回傳 null。
 */
function getUserInfo() {
  const email = Session.getActiveUser().getEmail();
  try {
    const users = USER_SHEET.getDataRange().getValues();
    // 從第二行開始找，跳過標頭
    for (let i = 1; i < users.length; i++) {
      if (users[i][0].toString().trim().toLowerCase() === email.toLowerCase()) {
        return {
          email: users[i][0],
          name: users[i][1],
          role: users[i][2],
          managedGroup: users[i][3] || null,
        };
      }
    }
    log('ERROR', 'getUserInfo', `使用者 ${email} 不在使用者管理表中。`);
    return null; // 找不到該使用者
  } catch (e) {
    log('ERROR', 'getUserInfo', e.toString());
    return null;
  }
}


// --- 會友資料管理 ---

/**
 * 根據使用者權限獲取會友列表。
 * @param {Object} userInfo - 從 getUserInfo() 獲取的使用者物件。
 * @returns {Array} 會友資料陣列。
 */
function getMembers(userInfo) {
  try {
    const data = MEMBER_SHEET.getDataRange().getValues();
    const headers = data.shift(); // 移除並取得標頭
    
    const members = data.map(row => {
        let member = {};
        headers.forEach((header, i) => {
            // 日期格式轉換
            if (header.includes('日期') && row[i] instanceof Date) {
                member[header] = Utilities.formatDate(row[i], Session.getScriptTimeZone(), "yyyy-MM-dd");
            } else {
                member[header] = row[i];
            }
        });
        return member;
    });

    if (!userInfo) return []; // 如果沒有使用者資訊，返回空陣列

    // 權限過濾
    if (userInfo.role === '管理員' || userInfo.role === '牧者') {
      return members; // 管理員和牧者可以看到所有人
    } else if (userInfo.role === '小組長' && userInfo.managedGroup) {
      // 小組長只能看到自己小組的成員
      return members.filter(member => member['歸屬小組'] === userInfo.managedGroup);
    }
    
    return []; // 其他角色看不到任何成員
  } catch (e) {
    log('ERROR', 'getMembers', e.toString());
    return [];
  }
}

/**
 * 新增或更新會友資料。
 * @param {Object} memberData - 會友資料物件。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveMember(memberData) {
  const userInfo = getUserInfo();
  if (userInfo.role !== '管理員' && userInfo.role !== '小組長') {
    return { success: false, message: '權限不足' };
  }

  try {
    const headers = MEMBER_SHEET.getRange(1, 1, 1, MEMBER_SHEET.getLastColumn()).getValues()[0];
    
    if (memberData['會友ID']) { // 更新
      const id = memberData['會友ID'];
      const data = MEMBER_SHEET.getDataRange().getValues();
      let rowIndex = -1;
      for(let i=1; i<data.length; i++){
        if(data[i][0] == id){
          rowIndex = i + 1;
          break;
        }
      }

      if(rowIndex === -1) return { success: false, message: '找不到指定的會友ID' };
      
      const rowData = headers.map(header => memberData[header] || '');
      MEMBER_SHEET.getRange(rowIndex, 1, 1, headers.length).setValues([rowData]);
      return { success: true, message: '會友資料更新成功！' };

    } else { // 新增
      const newId = 'M' + new Date().getTime(); // 產生一個簡單的唯一ID
      const createDate = new Date();
      memberData['會友ID'] = newId;
      memberData['建立日期'] = createDate;
      const newRow = headers.map(header => memberData[header] || '');
      MEMBER_SHEET.appendRow(newRow);
      return { success: true, message: '新會友已成功新增！', newId: newId };
    }
  } catch (e) {
    log('ERROR', 'saveMember', e.toString());
    return { success: false, message: '儲存失敗：' + e.toString() };
  }
}

// --- 聚會與點名 ---

/**
 * 獲取所有聚會設定。
 * @returns {Array} 聚會設定陣列。
 */
function getEvents() {
  try {
    const data = EVENT_SHEET.getDataRange().getValues();
    const headers = data.shift();
    const events = data.map(row => {
      let event = {};
      headers.forEach((header, i) => {
        event[header] = row[i];
      });
      // 確保聚會ID是字串
      event['聚會ID'] = event['聚會ID'].toString(); 
      return event;
    }).filter(event => event['聚會ID'] != ""); // 過濾掉空ID的行
    return events;
  } catch(e) {
    log('ERROR', 'getEvents', e.toString());
    return [];
  }
}

/**
 * 儲存點名紀錄。
 * @param {Object} attendanceData - 包含日期、聚會ID和出席狀況的物件。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveAttendance(attendanceData) {
   const userInfo = getUserInfo();
   if (!userInfo) {
     return { success: false, message: '權限不足，無法儲存' };
   }

   const { date, eventId, statuses } = attendanceData;
   const eventName = getEventValueById(eventId, 2); // 獲取聚會名稱

   if (!eventName) {
       log('ERROR', 'saveAttendance', `找不到 聚會ID: ${eventId}`);
       return { success: false, message: '儲存失敗：找不到對應的聚會。' };
   }

   try {
     const records = [];
     const timestamp = new Date();
     
     for (const memberId in statuses) {
       const memberName = getMemberNameById(memberId);
       const recordId = 'A' + new Date().getTime() + Math.random().toString(36).substr(2, 5);
       records.push([
         recordId,
         new Date(date),
         eventId,
         eventName,
         memberId,
         memberName,
         statuses[memberId], // 出席狀態
         userInfo.email,
         timestamp
       ]);
     }

     if(records.length > 0) {
       ATTENDANCE_SHEET.getRange(ATTENDANCE_SHEET.getLastRow() + 1, 1, records.length, records[0].length).setValues(records);
     }
     
     return { success: true, message: `成功記錄 ${records.length} 筆點名資料！` };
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
    
    if (isNew) { // 新增
      // 檢查ID是否重複
      const idRow = getEventRowById(eventId);
      if(idRow !== -1) {
          return { success: false, message: `儲存失敗：聚會ID "${eventId}" 已經存在。` };
      }
      EVENT_SHEET.appendRow(rowData);
      return { success: true, message: '新聚會已成功新增！' };
    } else { // 更新
      const rowIndex = getEventRowById(eventId);
      if(rowIndex === -1) {
          return { success: false, message: '找不到要更新的聚會ID。' };
      }
      EVENT_SHEET.getRange(rowIndex, 1, 1, headers.length).setValues([rowData]);
      return { success: true, message: '聚會資料更新成功！' };
    }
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
        
        // 警告：刪除聚會也會刪除點名總紀錄中相關的聚會名稱 (如果需要保留, 應採軟刪除)
        // 為了安全起見，應先檢查此聚會是否有關聯的點名紀錄
        // (此處為簡易版, 直接刪除)
        
        EVENT_SHEET.deleteRow(rowIndex);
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
    return []; // 權限控管
  }

  try {
    const { startDate, endDate } = params;
    const start = new Date(startDate);
    const end = new Date(endDate);

    const allMembers = MEMBER_SHEET.getDataRange().getValues();
    const attendanceRecords = ATTENDANCE_SHEET.getDataRange().getValues();

    const attendedMemberIds = new Set();

    // 篩選出在時間範圍內、且為'出席'的紀錄
    for(let i=1; i<attendanceRecords.length; i++) {
        const recordDate = new Date(attendanceRecords[i][1]);
        if(recordDate >= start && recordDate <= end && attendanceRecords[i][6] === '出席'){
            attendedMemberIds.add(attendanceRecords[i][4]); // 會友ID在第5欄
        }
    }

    const noShowMembers = [];
    // 從第二行開始遍歷所有會友
    for(let i=1; i<allMembers.length; i++) {
        const memberId = allMembers[i][0];
        if(!attendedMemberIds.has(memberId)){
            noShowMembers.push({
                name: allMembers[i][1], // 姓名
                phone: allMembers[i][4], // 電話
                group: allMembers[i][9]  // 小組
            });
        }
    }
    return noShowMembers;
  } catch(e) {
    log('ERROR', 'getNoShowReport', e.toString());
    return [];
  }
}

// --- 輔助函式 ---

/**
 * 寫入日誌。
 * @param {string} level - 日誌層級 (INFO, WARN, ERROR)。
 * @param {string} funcName - 函式名稱。
 * @param {string} message - 日誌訊息。
 */
function log(level, funcName, message) {
  LOG_SHEET.appendRow([new Date(), level, funcName, message]);
}

/**
 * 根據會友ID獲取姓名。
 * @param {string} memberId - 會友ID。
 * @returns {string} 會友姓名，找不到則返回 '未知'。
 */
function getMemberNameById(memberId) {
    // 效率考量，真實專案應使用快取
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
    if(!eventId) return -1;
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