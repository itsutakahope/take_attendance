/**
 * @OnlyCurrentDoc
 *
 * 教會點名暨會友關懷系統 - 後端主程式
 * Author: Claude (Google Apps Script專家)
 * Version: 2.1.0
 *
 * 更新記錄：
 * - v2.1.0: 新增儀表板功能，包含實時出席統計、趨勢分析和圖表顯示
 * - v2.0.3: 移除了所有 v1.x 的重複/測試 getMembers 函式，保留唯一的 getMembers 函式並套用 JSON.stringify 修復
 */

// --- 全域設定 ---
const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();
const ss = SpreadsheetApp.getActiveSpreadsheet();

// [v1.x] 基礎工作表
const MEMBER_SHEET = ss.getSheetByName('會友資料');
const USER_SHEET = ss.getSheetByName('使用者管理');
const EVENT_SHEET = ss.getSheetByName('聚會設定');
const ATTENDANCE_SHEET = ss.getSheetByName('點名總紀錄');
const LOG_SHEET = ss.getSheetByName('系統日誌');

// [v2.0] 新增工作表
const REL_SHEET = ss.getSheetByName('關係資料');
const MILESTONE_SHEET = ss.getSheetByName('歷程記錄');

/**
 * 啟動時檢查所有工作表是否存在
 */
function checkSheets() {
  Logger.log('=== 檢查工作表 (v2.0) ===');
  const sheets = {
    'MEMBER_SHEET (會友資料)': MEMBER_SHEET,
    'USER_SHEET (使用者管理)': USER_SHEET,
    'EVENT_SHEET (聚會設定)': EVENT_SHEET,
    'ATTENDANCE_SHEET (點名總紀錄)': ATTENDANCE_SHEET,
    'LOG_SHEET (系統日誌)': LOG_SHEET,
    'REL_SHEET (關係資料)': REL_SHEET,
    'MILESTONE_SHEET (歷程記錄)': MILESTONE_SHEET
  };
  
  for (const [key, sheet] of Object.entries(sheets)) {
    Logger.log(`${key}: ${sheet ? '✅ 存在' : '❌ 不存在'}`);
  }
}

/**
 * 當使用者開啟網頁應用程式時，執行此函式。
 * @param {Object} e - 事件物件。
 * @returns {HtmlOutput} - 渲染後的 HTML 頁面。
 */
function doGet(e) {
  const template = HtmlService.createTemplateFromFile('index');
  const output = template.evaluate()
    .setTitle('教會點名暨會友關懷系統 v2.1')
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
 * [v2.0] 
 * 獲取當前登入使用者的資訊（Email、姓名、角色、關聯會友ID）。
 * @returns {Object} 使用者資訊物件，若找不到則回傳基本資訊。
 */
function getUserInfo() {
  try {
    const email = Session.getActiveUser().getEmail();
    
    if (!email) {
      Logger.log('❌ 無法取得 Email');
      return null;
    }
    
    if (!USER_SHEET) {
        log('ERROR', 'getUserInfo', '`使用者管理` 工作表不存在或無法存取。');
        // 預設為管理員以便測試
        return {
          email: email,
          name: email.split('@')[0],
          role: '管理員',
          managedGroup: null,
          linkedMemberId: null // v2.0
        };
    }
    
    const users = USER_SHEET.getDataRange().getValues();
    const headers = users.shift(); // 取得標頭
    
    // [v2.0] 動態尋找欄位索引
    const emailIndex = headers.indexOf('Email');
    const nameIndex = headers.indexOf('姓名');
    const roleIndex = headers.indexOf('角色');
    const groupIndex = headers.indexOf('負責小組');
    const linkedMemberIdIndex = headers.indexOf('關聯會友ID'); // v2.0

    if (emailIndex === -1) {
      log('ERROR', 'getUserInfo', '`使用者管理` 工作表缺少 "Email" 標頭。');
      return null;
    }
    
    // 從資料行開始找
    for (let i = 0; i < users.length; i++) {
      const row = users[i];
      const userEmail = row[emailIndex] ? row[emailIndex].toString().trim().toLowerCase() : '';
      
      if (userEmail === email.toLowerCase()) {
        const userInfo = {
          email: row[emailIndex],
          name: row[nameIndex] || '未命名使用者',
          role: row[roleIndex] || '管理員',
          managedGroup: row[groupIndex] || null,
          linkedMemberId: row[linkedMemberIdIndex] || null // v2.0
        };
        Logger.log('✅ 找到使用者 (v2.0): ' + JSON.stringify(userInfo));
        return userInfo;
      }
    }
    
    Logger.log('⚠️ 使用者不在管理表中，回傳預設資訊');
    log('WARNING', 'getUserInfo', `使用者 ${email} 不在使用者管理表中，使用預設權限。`);
    
    // [v2.0] 找不到使用者時，回傳預設資訊
    return {
      email: email,
      name: email.split('@')[0],
      role: '管理員', // 預設為管理員
      managedGroup: null,
      linkedMemberId: null // v2.0
    };
    
  } catch (e) {
    Logger.log('❌ getUserInfo 發生錯誤: ' + e.toString());
    log('ERROR', 'getUserInfo', e.toString());
    return null;
  }
}


// --- 會友資料管理 ---

/**
 * [v2.0.3 Cleaned]
 * 獲取會友列表。
 * 這是此檔案中 *唯一* 的 getMembers 函式。
 */
function getMembers() {
  Logger.log('========================================');
  Logger.log('=== getMembers [v2.0.3 Cleaned] 開始 ===');
  Logger.log('時間: ' + new Date().toISOString());
  
  try {
    // 1. 檢查工作表
    Logger.log('步驟 1: 檢查 MEMBER_SHEET');
    if (!MEMBER_SHEET) {
      Logger.log('❌ MEMBER_SHEET 不存在');
      return JSON.stringify([]); // [v2.0.1] 失敗時回傳 JSON 字串
    }
    Logger.log('✅ MEMBER_SHEET 存在: ' + MEMBER_SHEET.getName());
    
    // 2. 讀取資料
    Logger.log('步驟 2: 讀取資料');
    const data = MEMBER_SHEET.getDataRange().getValues();
    Logger.log('✅ 讀取到 ' + data.length + ' 列');
    
    if (!data || data.length <= 1) {
      Logger.log('⚠️ 資料為空或只有標頭');
      return JSON.stringify([]); // [v2.0.1] 失敗時回傳 JSON 字串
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
        // [v2.0] 增強日期處理
        if (header && (header.includes('日期') || header.includes('生日')) && row[i] instanceof Date) {
          member[header] = Utilities.formatDate(row[i], Session.getScriptTimeZone(), "yyyy-MM-dd");
        } else {
          member[header] = row[i] !== undefined && row[i] !== null ? row[i] : '';
        }
      });
      return member;
    }).filter(member => member['會友ID'] && member['會友ID'].toString().trim() !== ""); // 確保有會友ID
    
    Logger.log('✅ 處理完成，共 ' + members.length + ' 筆');
    Logger.log('========================================');
    
    // [v2.0.1 修復] 強制序列化為 JSON 字串
    return JSON.stringify(members);
    
  } catch (error) {
    Logger.log('========================================');
    Logger.log('❌ 發生錯誤: ' + error.toString());
    Logger.log('錯誤堆疊: ' + error.stack);
    Logger.log('========================================');
    return JSON.stringify([]); // [v2.0.1] 失敗時回傳 JSON 字串
  }
}

/**
 * 新增或更新會友資料。
 * @param {Object} memberData - 會友資料物件。
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveMember(memberData) {
  const userInfo = getUserInfo();
  if (!userInfo || (userInfo.role !== '管理員' && userInfo.role !== '牧者' && userInfo.role !== '小組長')) {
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

// --- v2.0 關懷系統核心函式 ---

/**
 * [v2.0] 獲取單一會友的詳細資料 (基本、家庭、歷程)
 * @param {string} memberId - 會友ID
 * @returns {Object} 包含 basicInfo, relations, milestones, allMembersForDropdown 的物件
 */
function getMemberDetails(memberId) {
  try {
    Logger.log(`[v2.0] getMemberDetails: 開始取得 ${memberId} 的資料`);
    
    const memberMap = getMemberMap(); // 獲取 {ID: "姓名"} 對照表
    
    // 1. 獲取所有會友資料 (用於基本資料和下拉選單)
    // [v2.0.3] 呼叫 getMembers() 會回傳 JSON 字串，需解析
    const allMembersString = getMembers();
    const allMembers = JSON.parse(allMembersString); 
    
    // 2. 篩選基本資料
    const basicInfo = allMembers.find(m => m['會友ID'] == memberId);
    if (!basicInfo) {
      throw new Error(`找不到 ID 為 ${memberId} 的會友基本資料`);
    }

    // 3. 獲取家庭關係
    const relations = getFamilyMembers(memberId, memberMap);

    // 4. 獲取屬靈歷程
    const milestones = getMilestones(memberId);

    // 5. 準備下拉選單資料
    const allMembersForDropdown = allMembers.map(m => ({
      id: m['會友ID'],
      name: m['姓名']
    }));
    
    Logger.log(`[v2.0] getMemberDetails: ${memberId} 資料組合完畢`);

    // [v2.0.3] 此函式回傳給前端，同樣建議 JSON.stringify
    return JSON.stringify({
      basicInfo: basicInfo,
      relations: relations,
      milestones: milestones,
      allMembersForDropdown: allMembersForDropdown
    });

  } catch (e) {
    Logger.log(`❌ getMemberDetails 發生錯誤: ${e.toString()}`);
    log('ERROR', 'getMemberDetails', e.toString());
    // [v2.0.3] 失敗時也回傳 JSON
    return JSON.stringify({ success: false, message: e.toString() });
  }
}

/**
 * [v2.0 輔助] 獲取會友的家庭關係
 * @param {string} memberId - 會友ID
 * @param {Object} memberMap - 會友ID與姓名的對照表
 * @returns {Array} 家庭關係陣列
 */
function getFamilyMembers(memberId, memberMap) {
  if (!REL_SHEET) {
    log('WARNING', 'getFamilyMembers', '`關係資料` 工作表不存在');
    return [];
  }
  
  const data = REL_SHEET.getDataRange().getValues();
  if (data.length <= 1) return [];
  
  const headers = data.shift();
  const relations = [];

  data.forEach(row => {
    const rel = {};
    headers.forEach((h, i) => { rel[h] = row[i]; });
    
    // 尋找雙向關係
    if (rel['主體會友ID'] == memberId) {
      rel.targetName = memberMap[rel['對象會友ID']] || '未知會友';
      relations.push(rel);
    } else if (rel['對象會友ID'] == memberId) {
      // 為了方便前端顯示，我們將其反轉
      relations.push({
        '關係ID': rel['關係ID'],
        '主體會友ID': memberId,
        '關係類型': `(被)${rel['關係類型']}`, // e.g. (被)稱為父親
        '對象會友ID': rel['主體會友ID'],
        '建立日期': rel['建立日期'],
        'targetName': memberMap[rel['主體會友ID']] || '未知會友'
      });
    }
  });
  
  return relations;
}

/**
 * [v2.0 輔助] 獲取會友的屬靈歷程
 * @param {string} memberId - 會友ID
 * @returns {Array} 屬靈歷程陣列
 */
function getMilestones(memberId) {
  if (!MILESTONE_SHEET) {
    log('WARNING', 'getMilestones', '`歷程記錄` 工作表不存在');
    return [];
  }

  const data = MILESTONE_SHEET.getDataRange().getValues();
  if (data.length <= 1) return [];

  const headers = data.shift();
  const idIndex = headers.indexOf('會友ID');
  
  if (idIndex === -1) {
    log('ERROR', 'getMilestones', '`歷程記錄` 工作表缺少 "會友ID" 標頭');
    return [];
  }

  const milestones = [];
  data.forEach(row => {
    if (row[idIndex] == memberId) {
      const milestone = {};
      headers.forEach((h, i) => {
        if (h.includes('日期') && row[i] instanceof Date) {
          milestone[h] = Utilities.formatDate(row[i], Session.getScriptTimeZone(), "yyyy-MM-dd");
        } else {
          milestone[h] = row[i];
        }
      });
      milestones.push(milestone);
    }
  });

  return milestones;
}

/**
 * [v2.0] 新增一筆家庭關係
 * @param {Object} relData - 關係資料 { fromId, toId, type }
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveRelationship(relData) {
  if (!REL_SHEET) {
    return { success: false, message: '`關係資料` 工作表不存在' };
  }
  
  try {
    const { fromId, toId, type } = relData;
    if (!fromId || !toId || !type) {
      return { success: false, message: '資料不完整，無法新增關係' };
    }
    
    const newId = 'REL' + new Date().getTime();
    const newDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    
    // 欄位順序需對應 '關係資料' 工作表
    REL_SHEET.appendRow([
      newId,
      fromId,
      type,
      toId,
      newDate
    ]);
    
    log('INFO', 'saveRelationship', `新增關係: ${fromId} -> ${type} -> ${toId}`);
    return { success: true, message: '家庭關係已新增' };
    
  } catch (e) {
    log('ERROR', 'saveRelationship', e.toString());
    return { success: false, message: '儲存失敗：' + e.toString() };
  }
}

/**
 * [v2.0] 刪除一筆家庭關係
 * @param {string} relationshipId - 關係ID
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function deleteRelationship(relationshipId) {
  if (!REL_SHEET) {
    return { success: false, message: '`關係資料` 工作表不存在' };
  }
  
  try {
    const data = REL_SHEET.getRange("A:A").getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == relationshipId) {
        REL_SHEET.deleteRow(i + 1);
        log('INFO', 'deleteRelationship', `刪除關係: ${relationshipId}`);
        return { success: true, message: '家庭關係已刪除' };
      }
    }
    return { success: false, message: '找不到要刪除的關係ID' };
  } catch (e) {
    log('ERROR', 'deleteRelationship', e.toString());
    return { success: false, message: '刪除失敗：' + e.toString() };
  }
}

/**
 * [v2.0] 新增一筆屬靈歷程
 * @param {Object} milestoneData - 歷程資料 { memberId, name, date, notes }
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function saveMilestone(milestoneData) {
  if (!MILESTONE_SHEET) {
    return { success: false, message: '`歷程記錄` 工作表不存在' };
  }
  
  try {
    const { memberId, name, date, notes } = milestoneData;
    if (!memberId || !name || !date) {
      return { success: false, message: '資料不完整，無法新增歷程' };
    }
    
    const newId = 'MS' + new Date().getTime();
    
    // 欄位順序需對應 '歷程記錄' 工作表
    MILESTONE_SHEET.appendRow([
      newId,
      memberId,
      name,
      date,
      notes || ''
    ]);
    
    log('INFO', 'saveMilestone', `新增歷程: ${memberId} -> ${name}`);
    return { success: true, message: '屬靈歷程已新增' };
    
  } catch (e) {
    log('ERROR', 'saveMilestone', e.toString());
    return { success: false, message: '儲存失敗：' + e.toString() };
  }
}

/**
 * [v2.0] 刪除一筆屬靈歷程
 * @param {string} milestoneId - 歷程ID
 * @returns {Object} 包含成功狀態和訊息的物件。
 */
function deleteMilestone(milestoneId) {
  if (!MILESTONE_SHEET) {
    return { success: false, message: '`歷程記錄` 工作表不存在' };
  }
  
  try {
    const data = MILESTONE_SHEET.getRange("A:A").getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == milestoneId) {
        MILESTONE_SHEET.deleteRow(i + 1);
        log('INFO', 'deleteMilestone', `刪除歷程: ${milestoneId}`);
        return { success: true, message: '屬靈歷程已刪除' };
      }
    }
    return { success: false, message: '找不到要刪除的歷程ID' };
  } catch (e) {
    log('ERROR', 'deleteMilestone', e.toString());
    return { success: false, message: '刪除失敗：' + e.toString() };
  }
}


// --- 聚會與點名 (v1.x) ---

/**
 * 獲取所有聚會設定。
 * [v2.0.3] 同樣改為回傳 JSON 字串
 * @returns {string} 聚會設定陣列的 JSON 字串。
 */
function getEvents() {
  let events = [];
  try {
    if (!EVENT_SHEET) {
        log('ERROR', 'getEvents', '`聚會設定` 工作表不存在或無法存取。');
        return JSON.stringify([]); 
    }
    let data = EVENT_SHEET.getDataRange().getValues();
    if (!data || data.length <= 1) return JSON.stringify([]);
    const headers = data.shift();
    if (!headers || headers.length === 0) return JSON.stringify([]); 

    events = data.map(row => {
      let event = {};
      headers.forEach((header, i) => { event[header] = row[i] || ''; });
      event['聚會ID'] = event['聚會ID'] ? event['聚會ID'].toString() : ''; 
      return event;
    }).filter(event => event['聚會ID'] && event['聚會ID'].trim() !== ""); 
    
    return JSON.stringify(events);
  } catch(e) {
    log('ERROR', 'getEvents', e.toString());
    return JSON.stringify([]); 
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
     return { success: false, message: '無法取得使用者資訊' };
   }

   const { date, eventId, statuses } = attendanceData;
   const eventName = getEventValueById(eventId, 2); 

   if (!eventName) {
     return { success: false, message: '聚會不存在' };
   }

   try {
     const memberMap = getMemberMap(); // [v2.0 優化] 使用 Map 查詢
     
     for (const [memberId, status] of Object.entries(statuses)) {
       const memberName = memberMap[memberId] || '未知';
       ATTENDANCE_SHEET.appendRow([
         new Date(), // [v2.0] 紀錄ID 應為自動生成, 此處改為點名時間
         date, 
         eventId, 
         eventName, 
         memberId, 
         memberName, 
         status, 
         userInfo.name, // [v2.0] 改為點名者姓名
         new Date() // [v2.0] 點名時間戳
       ]);
     }
     log('INFO', 'saveAttendance', `${eventName} 點名紀錄已儲存，共 ${Object.keys(statuses).length} 筆`);
     return { success: true, message: '點名紀錄已儲存' };
   } catch(e) {
     log('ERROR', 'saveAttendance', e.toString());
     return { success: false, message: '儲存失敗：' + e.toString() };
   }
}

// --- (v1.x) 聚會管理 ---

/**
 * 新增或更新聚會設定。
 * @param {Object} eventData - 聚會資料物件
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


// --- 報表功能 (v1.x) ---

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
    // [v2.0.3] 呼叫 getMembers() 會回傳 JSON 字串，需解析
    const memberData = JSON.parse(getMembers());

    const attHeaders = attendanceData.shift();
    // [v2.0.3] memberData 已經是物件陣列，不需要 .shift() 標頭
    const memHeaders = (memberData.length > 0) ? Object.keys(memberData[0]) : [];

    // [v2.0] 找出欄位索引
    const attDateIndex = attHeaders.indexOf('聚會日期');
    const attMemberIdIndex = attHeaders.indexOf('會友ID');

    const attendedMembers = new Set();
    attendanceData.forEach(row => {
      const date = row[attDateIndex];
      if (date >= new Date(startDate) && date <= new Date(endDate)) {
        attendedMembers.add(row[attMemberIdIndex]); // 會友ID
      }
    });

    const noShowMembers = memberData.filter(rowObj => {
      const memberId = rowObj['會友ID'];
      return memberId && !attendedMembers.has(memberId);
    });
    // [v2.0.3] 不需再 map，已經是物件

    log('INFO', 'getNoShowReport', `產生報表：${startDate} ~ ${endDate}，共 ${noShowMembers.length} 位未聚會會友`);
    return noShowMembers;
  } catch(e) {
    log('ERROR', 'getNoShowReport', e.toString());
    return [];
  }
}


// --- v2.1 儀表板功能 ---

/**
 * [v2.1] 獲取儀表板統計數據
 * @returns {string} JSON 字串，包含最新聚會統計和趨勢數據
 */
function getDashboardStats() {
  try {
    Logger.log('[v2.1] getDashboardStats: 開始獲取儀表板數據');

    if (!ATTENDANCE_SHEET || !EVENT_SHEET) {
      return JSON.stringify({ success: false, message: '工作表不存在' });
    }

    const attendanceData = ATTENDANCE_SHEET.getDataRange().getValues();
    if (attendanceData.length <= 1) {
      return JSON.stringify({ success: true, latestEvents: [], monthlyStats: [], quarterlyStats: [] });
    }

    const headers = attendanceData.shift();
    const dateIndex = headers.indexOf('聚會日期');
    const eventIdIndex = headers.indexOf('聚會ID');
    const eventNameIndex = headers.indexOf('聚會名稱');
    const memberIdIndex = headers.indexOf('會友ID');
    const statusIndex = headers.indexOf('出席狀態');

    // 按聚會分組統計
    const eventMap = {};

    attendanceData.forEach(row => {
      const eventId = row[eventIdIndex];
      const eventName = row[eventNameIndex];
      const date = row[dateIndex];
      const memberId = row[memberIdIndex];
      const status = row[statusIndex];

      if (!eventId || !date) return;

      const dateStr = Utilities.formatDate(new Date(date), Session.getScriptTimeZone(), "yyyy-MM-dd");
      const key = `${eventId}_${dateStr}`;

      if (!eventMap[key]) {
        eventMap[key] = {
          eventId: eventId,
          eventName: eventName,
          date: dateStr,
          dateObj: new Date(date),
          attendees: new Set(),
          totalCount: 0
        };
      }

      if (status === '出席') {
        eventMap[key].attendees.add(memberId);
      }
      eventMap[key].totalCount++;
    });

    // 轉換為陣列並排序
    const eventsList = Object.values(eventMap).map(e => ({
      eventId: e.eventId,
      eventName: e.eventName,
      date: e.date,
      dateObj: e.dateObj,
      attendanceCount: e.attendees.size,
      totalCount: e.totalCount
    })).sort((a, b) => b.dateObj - a.dateObj);

    // 獲取每個聚會的最新記錄和前一次記錄
    const latestEvents = [];
    const eventLatestMap = {};

    eventsList.forEach(event => {
      if (!eventLatestMap[event.eventId]) {
        eventLatestMap[event.eventId] = [];
      }
      eventLatestMap[event.eventId].push(event);
    });

    // 計算每個聚會的變化
    for (const eventId in eventLatestMap) {
      const records = eventLatestMap[eventId];
      if (records.length === 0) continue;

      const latest = records[0];
      const previous = records.length > 1 ? records[1] : null;

      let changePercent = 0;
      let changeCount = 0;

      if (previous && previous.attendanceCount > 0) {
        changeCount = latest.attendanceCount - previous.attendanceCount;
        changePercent = ((changeCount / previous.attendanceCount) * 100).toFixed(1);
      }

      latestEvents.push({
        eventId: latest.eventId,
        eventName: latest.eventName,
        date: latest.date,
        attendanceCount: latest.attendanceCount,
        previousCount: previous ? previous.attendanceCount : 0,
        previousDate: previous ? previous.date : null,
        changePercent: parseFloat(changePercent),
        changeCount: changeCount
      });
    }

    // 計算每月統計
    const monthlyMap = {};
    eventsList.forEach(event => {
      const monthKey = event.date.substring(0, 7); // YYYY-MM
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, totalAttendance: 0, eventCount: 0 };
      }
      monthlyMap[monthKey].totalAttendance += event.attendanceCount;
      monthlyMap[monthKey].eventCount++;
    });

    const monthlyStats = Object.values(monthlyMap)
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 12)
      .reverse();

    // 計算每季統計
    const quarterlyMap = {};
    eventsList.forEach(event => {
      const year = event.date.substring(0, 4);
      const month = parseInt(event.date.substring(5, 7));
      const quarter = Math.ceil(month / 3);
      const quarterKey = `${year}-Q${quarter}`;

      if (!quarterlyMap[quarterKey]) {
        quarterlyMap[quarterKey] = { quarter: quarterKey, totalAttendance: 0, eventCount: 0 };
      }
      quarterlyMap[quarterKey].totalAttendance += event.attendanceCount;
      quarterlyMap[quarterKey].eventCount++;
    });

    const quarterlyStats = Object.values(quarterlyMap)
      .sort((a, b) => b.quarter.localeCompare(a.quarter))
      .slice(0, 8)
      .reverse();

    Logger.log('[v2.1] getDashboardStats: 數據處理完成');

    return JSON.stringify({
      success: true,
      latestEvents: latestEvents,
      monthlyStats: monthlyStats,
      quarterlyStats: quarterlyStats
    });

  } catch (e) {
    Logger.log('❌ getDashboardStats 發生錯誤: ' + e.toString());
    log('ERROR', 'getDashboardStats', e.toString());
    return JSON.stringify({ success: false, message: e.toString() });
  }
}

/**
 * [v2.1] 獲取特定聚會的歷史出席趨勢
 * @param {string} eventId - 聚會ID
 * @param {number} limit - 限制返回的記錄數量（預設20）
 * @returns {string} JSON 字串，包含該聚會的歷史出席數據
 */
function getEventAttendanceHistory(eventId, limit = 20) {
  try {
    Logger.log(`[v2.1] getEventAttendanceHistory: 獲取 ${eventId} 的歷史數據`);

    if (!ATTENDANCE_SHEET) {
      return JSON.stringify({ success: false, message: '點名總紀錄工作表不存在' });
    }

    const attendanceData = ATTENDANCE_SHEET.getDataRange().getValues();
    if (attendanceData.length <= 1) {
      return JSON.stringify({ success: true, history: [] });
    }

    const headers = attendanceData.shift();
    const dateIndex = headers.indexOf('聚會日期');
    const eventIdIndex = headers.indexOf('聚會ID');
    const eventNameIndex = headers.indexOf('聚會名稱');
    const memberIdIndex = headers.indexOf('會友ID');
    const statusIndex = headers.indexOf('出席狀態');

    // 篩選該聚會的記錄
    const eventRecords = {};

    attendanceData.forEach(row => {
      if (row[eventIdIndex] != eventId) return;

      const date = row[dateIndex];
      if (!date) return;

      const dateStr = Utilities.formatDate(new Date(date), Session.getScriptTimeZone(), "yyyy-MM-dd");

      if (!eventRecords[dateStr]) {
        eventRecords[dateStr] = {
          date: dateStr,
          dateObj: new Date(date),
          eventName: row[eventNameIndex],
          attendees: new Set(),
          totalCount: 0
        };
      }

      if (row[statusIndex] === '出席') {
        eventRecords[dateStr].attendees.add(row[memberIdIndex]);
      }
      eventRecords[dateStr].totalCount++;
    });

    // 轉換為陣列並排序
    const history = Object.values(eventRecords)
      .map(record => ({
        date: record.date,
        eventName: record.eventName,
        attendanceCount: record.attendees.size,
        totalCount: record.totalCount
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, limit)
      .reverse();

    Logger.log(`[v2.1] getEventAttendanceHistory: 找到 ${history.length} 筆記錄`);

    return JSON.stringify({
      success: true,
      eventId: eventId,
      history: history
    });

  } catch (e) {
    Logger.log('❌ getEventAttendanceHistory 發生錯誤: ' + e.toString());
    log('ERROR', 'getEventAttendanceHistory', e.toString());
    return JSON.stringify({ success: false, message: e.toString() });
  }
}

// --- 輔助函式 ---

/**
 * 寫入日誌。
 * @param {string} level - 層級 (INFO, ERROR, WARNING)
 * @param {string} funcName - 函式名稱
 * @param {string} message - 訊息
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
 * [v2.0 輔助] 建立一個 {ID: "姓名"} 的快速對照表
 * @returns {Object} e.g. { "M123": "王小明", "M124": "陳大" }
 */
function getMemberMap() {
  if (!MEMBER_SHEET) return {};
  const data = MEMBER_SHEET.getRange("A2:B").getValues();
  const map = {};
  for(let i=0; i<data.length; i++) {
    if(data[i][0]) {
      map[data[i][0]] = data[i][1] || '未命名';
    }
  }
  return map;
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
    const row = getEventRowById(String(eventId)); // [v2.0.1] 修正
    if (row === -1) return null;
    return EVENT_SHEET.getRange(row, colIndex).getValue();
}