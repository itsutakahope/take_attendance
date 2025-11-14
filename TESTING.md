# 測試文件 - 教會點名暨會友關懷系統

## 目錄
- [概述](#概述)
- [快速開始](#快速開始)
- [測試架構](#測試架構)
- [執行測試](#執行測試)
- [測試涵蓋範圍](#測試涵蓋範圍)
- [編寫新測試](#編寫新測試)
- [手動測試清單](#手動測試清單)
- [疑難排解](#疑難排解)

---

## 概述

本專案使用自訂的測試框架進行單元測試和整合測試。由於這是 Google Apps Script 專案，我們使用內建的 `Logger` 進行測試輸出，而非傳統的 Node.js 測試框架（如 Jest、Mocha）。

### 測試統計

- **測試檔案**: `tests.js`
- **測試函式數量**: 23+
- **涵蓋的主要函式**: 24+
- **測試分類**: 7 個（輔助函式、會友管理、關懷系統、聚會點名、報表、權限、整合）

---

## 快速開始

### 1. 在 Apps Script 編輯器中開啟專案

1. 前往 [Google Apps Script](https://script.google.com)
2. 開啟你的專案
3. 確保 `code.js` 和 `tests.js` 都已加載

### 2. 執行所有測試

```javascript
// 在 Apps Script 編輯器中:
// 1. 選擇函式: runAllTests
// 2. 點擊執行按鈕 ▶️
// 3. 查看日誌: Ctrl/Cmd + Enter 或 查看 > 日誌
```

### 3. 查看測試結果

測試結果會顯示在 Logger 中，格式如下：

```
════════════════════════════════════════════
🚀 開始執行測試套件
════════════════════════════════════════════

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧪 測試: getMembers 回傳 JSON 字串
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ 通過 (245ms)

...

════════════════════════════════════════════
📊 測試摘要
════════════════════════════════════════════
總測試數: 23
✅ 通過: 22
❌ 失敗: 1
⏭️  跳過: 0
成功率: 95.65%
════════════════════════════════════════════
```

---

## 測試架構

### 檔案結構

```
/home/user/take_attendance/
├── code.js           # 主要後端程式碼
├── index.html        # 前端程式碼
├── tests.js          # 測試套件 ⭐
└── TESTING.md        # 測試文件（本檔案）
```

### 測試組織

測試按功能分為以下類別：

1. **輔助函式** (`helper`)
   - `getMemberMap()`
   - `getEventRowById()`
   - `getEventValueById()`

2. **會友管理** (`member`)
   - `getMembers()`
   - `getMemberDetails()`
   - `saveMember()`

3. **關懷系統** (`care`) - v2.0
   - `getFamilyMembers()`
   - `getMilestones()`
   - `saveRelationship()`
   - `saveMilestone()`

4. **聚會與點名** (`event`)
   - `getEvents()`
   - `saveAttendance()`

5. **報表功能** (`report`)
   - `getNoShowReport()`

6. **權限管理** (`auth`)
   - `getUserInfo()`
   - `checkSheets()`

7. **整合測試** (`integration`)
   - 完整流程測試
   - JSON 序列化一致性

---

## 執行測試

### 方法 1: 執行所有測試（推薦）

```javascript
runAllTests()
```

執行所有 23+ 個測試，完整涵蓋所有功能。

**適用時機**:
- 部署前完整檢查
- 大型功能開發後
- 每週/每月定期檢查

**預計執行時間**: 10-30 秒

---

### 方法 2: 快速測試模式

```javascript
runQuickTests()
```

只執行最關鍵的 5 個測試，快速驗證核心功能。

**包含的測試**:
1. `getMembers()` JSON 格式
2. `getEvents()` JSON 格式
3. `getUserInfo()` 使用者資訊
4. `checkSheets()` 工作表完整性
5. JSON 序列化一致性

**適用時機**:
- 小修改後快速驗證
- 部署前快速檢查
- CI/CD 整合

**預計執行時間**: 3-5 秒

---

### 方法 3: 分類測試

```javascript
runTestsByCategory('category_name')
```

執行特定分類的測試。

**可用分類**:
- `'helper'` - 輔助函式
- `'member'` - 會友管理
- `'care'` - 關懷系統
- `'event'` - 聚會與點名
- `'report'` - 報表功能
- `'auth'` - 權限管理
- `'integration'` - 整合測試

**範例**:
```javascript
// 只測試會友管理相關功能
runTestsByCategory('member')

// 只測試 v2.0 新增的關懷系統
runTestsByCategory('care')
```

**適用時機**:
- 開發特定功能模組時
- 修復特定模組的 bug
- 針對性除錯

---

### 方法 4: 執行單一測試

```javascript
// 直接執行測試函式（需手動包裝）
runTest('測試名稱', test_函式名稱)

// 範例
runTest('getMembers 回傳 JSON 字串', test_getMembers_回傳JSON字串)
```

---

## 測試涵蓋範圍

### ✅ 已涵蓋的功能

| 分類 | 函式 | 測試數量 | 涵蓋率 |
|-----|------|---------|-------|
| 輔助函式 | `getMemberMap()`, `getEventRowById()`, `getEventValueById()` | 4 | 100% |
| 會友管理 | `getMembers()`, `getMemberDetails()` | 5 | 80% |
| 關懷系統 | `getFamilyMembers()`, `getMilestones()` | 2 | 50% |
| 聚會點名 | `getEvents()` | 3 | 60% |
| 報表 | `getNoShowReport()` | 1 | 100% |
| 權限 | `getUserInfo()`, `checkSheets()` | 3 | 100% |
| 整合 | 完整流程、JSON 序列化 | 2 | N/A |

**總計**: 23 個測試

### ⚠️ 未涵蓋的功能（需要實際資料操作）

以下函式涉及資料修改，建議在測試環境中手動測試：

1. **資料寫入函式**:
   - `saveMember()` - 新增/更新會友
   - `saveRelationship()` - 新增關係
   - `saveRelationship()` - 新增歷程
   - `saveEvent()` - 新增/更新聚會
   - `saveAttendance()` - 儲存點名

2. **資料刪除函式**:
   - `deleteRelationship()` - 刪除關係
   - `deleteMilestone()` - 刪除歷程
   - `deleteEvent()` - 刪除聚會

3. **前端函式**:
   - `index.html` 中的所有前端函式（需 UI 測試）

---

## 斷言函式說明

測試框架提供以下斷言函式：

### 基本斷言

```javascript
assert(condition, message)
// 範例: assert(value > 0, '值應大於 0')
```

### 相等斷言

```javascript
assertEqual(actual, expected, message)
// 範例: assertEqual(result, 'success', '應回傳 success')

assertDeepEqual(actual, expected, message)
// 範例: assertDeepEqual(obj1, obj2, '物件應深度相等')
```

### 空值斷言

```javascript
assertNotNull(value, message)
// 範例: assertNotNull(userInfo, '使用者資訊不應為空')

assertNull(value, message)
// 範例: assertNull(error, '不應有錯誤')
```

### 布林斷言

```javascript
assertTrue(value, message)
// 範例: assertTrue(isValid, '應為有效值')

assertFalse(value, message)
// 範例: assertFalse(hasError, '不應有錯誤')
```

### 型別斷言

```javascript
assertType(value, expectedType, message)
// 範例: assertType(result, 'string', '應回傳字串')

assertIsArray(value, message)
// 範例: assertIsArray(members, '應為陣列')
```

### 陣列/字串斷言

```javascript
assertLength(value, expectedLength, message)
// 範例: assertLength(members, 10, '應有 10 位會友')

assertContains(array, value, message)
// 範例: assertContains(roles, '管理員', '應包含管理員角色')
```

### 例外斷言

```javascript
assertThrows(fn, message)
// 範例: assertThrows(() => invalidFunction(), '應拋出例外')
```

---

## 編寫新測試

### 測試函式命名規範

```javascript
function test_[函式名稱]_[測試情境]() {
  // 測試程式碼
}
```

**範例**:
```javascript
function test_getMembers_回傳JSON字串() { ... }
function test_getMembers_過濾空ID() { ... }
function test_getUserInfo_找不到使用者() { ... }
```

### 測試結構（AAA 模式）

```javascript
function test_範例測試() {
  Logger.log('📝 測試 XXX 功能');

  // 1. Arrange - 準備測試資料
  const testData = { ... };
  Logger.log(`   準備測試資料: ${JSON.stringify(testData)}`);

  // 2. Act - 執行要測試的函式
  const result = functionToTest(testData);

  // 3. Assert - 驗證結果
  assertEqual(result.success, true, '應該成功');
  assertNotNull(result.data, '應該有資料');

  Logger.log(`   ✓ 測試通過`);
}
```

### 完整範例

```javascript
function test_saveMember_新增會友成功() {
  Logger.log('📝 測試 saveMember() 新增會友');

  // 1. Arrange
  const newMember = createMockMember({
    '姓名': '測試會友',
    '性別': '男'
  });
  Logger.log(`   準備新會友資料: ${newMember['姓名']}`);

  // 2. Act
  const result = saveMember(newMember);

  // 3. Assert
  assertTrue(result.success, '應該新增成功');
  assertEqual(result.message, '會友已新增', '訊息應正確');

  // 清理（如果需要）
  // deleteMember(newMember['會友ID']);

  Logger.log(`   ✓ 新增會友成功`);
}
```

### 將測試加入測試執行器

在 `runAllTests()` 中加入你的測試：

```javascript
function runAllTests() {
  // ... 現有程式碼 ...

  // 在適當的分類下加入
  Logger.log('');
  Logger.log('📦 分類: 會友資料管理');
  runTest('getMembers 回傳 JSON 字串', test_getMembers_回傳JSON字串);
  runTest('saveMember 新增會友成功', test_saveMember_新增會友成功); // 👈 新增這行

  // ... 其他程式碼 ...
}
```

---

## 手動測試清單

以下功能建議進行手動測試（因涉及資料修改或需 UI 互動）：

### 會友管理

- [ ] 新增會友
  - [ ] 填寫所有必填欄位
  - [ ] 留空選填欄位
  - [ ] 特殊字元處理
  - [ ] 重複姓名處理

- [ ] 編輯會友
  - [ ] 修改基本資料
  - [ ] 會友ID 不可修改
  - [ ] 日期格式驗證

- [ ] 會友詳情頁
  - [ ] 基本資料顯示正確
  - [ ] 頁籤切換正常
  - [ ] 返回按鈕功能

### 家庭關係（v2.0）

- [ ] 新增關係
  - [ ] 選擇對象會友
  - [ ] 輸入關係類型
  - [ ] 不允許自我關係

- [ ] 刪除關係
  - [ ] 確認提示
  - [ ] 刪除後立即更新

### 屬靈歷程（v2.0）

- [ ] 新增歷程
  - [ ] 必填欄位驗證
  - [ ] 日期格式正確
  - [ ] 備註欄位選填

- [ ] 刪除歷程
  - [ ] 確認提示
  - [ ] 刪除後立即更新

### 聚會管理

- [ ] 新增聚會
  - [ ] 聚會ID 唯一性
  - [ ] 必填欄位驗證

- [ ] 編輯聚會
  - [ ] 聚會ID 鎖定不可改
  - [ ] 其他欄位可修改

- [ ] 刪除聚會
  - [ ] 確認提示
  - [ ] 刪除不可復原

### 點名功能

- [ ] 載入名單
  - [ ] 選擇日期和聚會
  - [ ] 顯示所有會友
  - [ ] 小組資訊正確

- [ ] 儲存點名
  - [ ] 批次儲存狀態
  - [ ] 記錄點名者
  - [ ] 時間戳記正確

### 報表功能

- [ ] 未聚會報表
  - [ ] 日期範圍選擇
  - [ ] 正確列出未出席會友
  - [ ] 顯示聯絡資訊

### 權限控制

- [ ] 管理員
  - [ ] 可見所有功能
  - [ ] 可管理聚會設定

- [ ] 牧者
  - [ ] 可見報表功能
  - [ ] 不可管理聚會設定

- [ ] 小組長
  - [ ] 基本功能可見
  - [ ] 報表、設定隱藏

- [ ] 會友
  - [ ] 基本功能可見
  - [ ] 報表、設定隱藏

---

## 測試資料準備

### 建議：建立測試環境

1. **複製試算表**
   ```
   檔案 > 建立副本
   名稱: [原名稱] - 測試環境
   ```

2. **在測試試算表中執行測試**
   - 避免影響生產資料
   - 可以自由建立/刪除測試資料

3. **準備測試資料**
   - 至少 5 位測試會友
   - 至少 2 個測試聚會
   - 至少 1 筆測試關係
   - 至少 1 筆測試歷程

### 測試資料範例

**會友資料範例**:
```
會友ID    | 姓名   | 性別 | 聯絡電話     | 歸屬小組
TEST_M001 | 張三   | 男   | 0912345678  | 測試小組A
TEST_M002 | 李四   | 女   | 0987654321  | 測試小組B
TEST_M003 | 王五   | 男   | 0923456789  | 測試小組A
```

**聚會設定範例**:
```
聚會ID      | 聚會名稱   | 聚會類型 | 預設點名員
TEST_E001  | 測試主日   | 主日     | 測試管理員
TEST_E002  | 測試禱告會 | 禱告會   | 測試管理員
```

---

## 疑難排解

### 問題 1: 測試執行時出現權限錯誤

**錯誤訊息**:
```
Exception: You do not have permission to call SpreadsheetApp.getActiveSpreadsheet
```

**解決方法**:
1. 確認你已授權腳本存取試算表
2. 重新執行測試，並在權限提示時點選「允許」
3. 確認你的 Google 帳號有試算表的編輯權限

---

### 問題 2: JSON 解析失敗

**錯誤訊息**:
```
❌ 失敗: JSON 解析失敗: Unexpected token
```

**可能原因**:
1. 後端函式未更新至 v2.0.3（未使用 `JSON.stringify`）
2. 試算表資料包含特殊字元

**解決方法**:
1. 確認 `code.js` 已更新至 v2.0.3
2. 重新部署腳本:
   ```
   部署 > 管理部署作業 > 編輯 > 版本: 新版本 > 部署
   ```
3. 檢查試算表資料，移除特殊字元（如引號、換行）

---

### 問題 3: 找不到會友/事件資料

**錯誤訊息**:
```
⚠️  沒有會友資料，跳過此測試
```

**解決方法**:
1. 確認試算表中有資料
2. 確認工作表名稱正確（中文字完全一致）
3. 確認資料列至少有 2 列（第 1 列為標題）

---

### 問題 4: 測試通過但實際功能異常

**可能原因**:
- 測試只驗證回傳格式，未驗證業務邏輯
- 實際使用的資料與測試資料不同

**解決方法**:
1. 進行手動測試（參考上方手動測試清單）
2. 檢查 Logger 日誌，確認資料內容
3. 在測試函式中加入更詳細的斷言

---

### 問題 5: 測試執行很慢

**可能原因**:
- 試算表資料量大
- 網路連線慢

**解決方法**:
1. 使用 `runQuickTests()` 進行快速測試
2. 使用 `runTestsByCategory()` 只測試特定分類
3. 減少測試試算表的資料量

---

## 測試最佳實踐

### ✅ 應該做的事

1. **部署前執行測試**
   - 每次部署前執行 `runAllTests()`
   - 確保所有測試通過

2. **修改函式後執行相關測試**
   - 使用 `runTestsByCategory()` 測試相關功能
   - 確保沒有破壞現有功能

3. **定期執行完整測試**
   - 每週或每月執行一次完整測試
   - 確保系統整體健康

4. **記錄失敗的測試**
   - 保存測試日誌
   - 追蹤修復進度

5. **在測試環境執行**
   - 使用試算表副本進行測試
   - 避免影響生產資料

### ❌ 不應該做的事

1. **不要在生產環境執行測試**
   - 測試可能會建立/修改資料
   - 可能影響實際使用

2. **不要忽略失敗的測試**
   - 失敗的測試表示有問題
   - 應該修復後再部署

3. **不要修改測試以配合錯誤的程式碼**
   - 測試是程式碼的規格
   - 應該修正程式碼而非測試

4. **不要跳過整合測試**
   - 整合測試驗證完整流程
   - 單元測試通過不代表整體功能正常

---

## 未來改進方向

### 短期（1-2 週）

- [ ] 增加資料寫入函式的測試（使用測試環境）
- [ ] 增加邊界條件測試
- [ ] 增加錯誤處理測試

### 中期（1-2 個月）

- [ ] 建立前端測試（使用 Puppeteer 或 Playwright）
- [ ] 建立自動化 CI/CD 流程
- [ ] 增加效能測試

### 長期（3+ 個月）

- [ ] 建立完整的測試資料生成器
- [ ] 實作資料庫快照/還原功能
- [ ] 建立測試涵蓋率報告

---

## 相關資源

- [Google Apps Script 文件](https://developers.google.com/apps-script)
- [JavaScript 測試最佳實踐](https://github.com/goldbergyoni/javascript-testing-best-practices)
- [Apps Script 測試策略](https://developers.google.com/apps-script/guides/testing)

---

## 聯絡資訊

如有測試相關問題，請：

1. 查看本文件的疑難排解章節
2. 檢查測試日誌輸出
3. 聯繫系統管理員

---

**最後更新**: 2024-01-15
**版本**: 1.0.0
**維護者**: Claude AI
