/**
 * Bohol Cluster 1 IPCRF - Ratings Portal
 * Google Apps Script Backend (Code.gs)
 */

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Bohol Cluster 1 IPCRF - Ratings Portal')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Process the submission from the worker portal.
 * Saves data to a Google Sheet and uploads the file to Google Drive.
 * 
 * @param {Object} data - The form data containing name, position, area, score, and base64 file.
 * @return {Object} An object containing success status, tracking ID, and details.
 */
function processSubmission(data) {
  try {
    var sheet = getOrCreateSubmissionsSheet();
    var folder = getOrCreatePDFsFolder();
    
    // Save file to Google Drive if present
    var fileUrl = "";
    var fileName = "";
    if (data.fileData && data.fileName) {
      var fileBytes = Utilities.base64Decode(data.fileData.split(',')[1]);
      var blob = Utilities.newBlob(fileBytes, data.fileType, data.fileName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fileUrl = file.getUrl();
      fileName = data.fileName;
    }
    
    // Generate a unique ID (sequential)
    var timestamp = new Date();
    var submissionId = sheet.getLastRow();
    
    // Append to sheet
    // Format: Timestamp, ID, Full Name, Position, Area of Assignment, IPCR Score, PDF URL, Status, Rejection Reason, Date Submitted
    sheet.appendRow([
      timestamp,
      submissionId,
      data.employeeId,
      data.fullName,
      data.position,
      data.area,
      parseFloat(data.score).toFixed(5),
      fileUrl,
      "Pending",
      "", // Rejection Reason
      new Date().toISOString()
    ]);
    
    return {
      success: true,
      id: submissionId,
      message: "Submission processed successfully"
    };
  } catch (error) {
    Logger.log("Error in processSubmission: " + error.toString());
    return {
      success: false,
      message: "An error occurred: " + error.toString()
    };
  }
}

/**
 * Gets or creates the sheet for storing submissions.
 */
function getOrCreateSubmissionsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetName = "IPCRF Submissions";
  var sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    // Write headers
    sheet.appendRow([
      "Timestamp", 
      "ID", 
      "ID Number", 
      "Full Name", 
      "Position", 
      "Area of Assignment", 
      "IPCR Score", 
      "PDF Document Link", 
      "Status", 
      "Rejection Reason",
      "Date Submitted"
    ]);
    // Format header row
    var headerRange = sheet.getRange(1, 1, 1, 11);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#0f2b5c");
    headerRange.setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  
  return sheet;
}

/**
 * Gets or creates the folder in Drive for saving PDFs.
 */
function getOrCreatePDFsFolder() {
  var folderName = "Bohol Cluster 1 IPCRF PDFs";
  var folders = DriveApp.getFoldersByName(folderName);
  
  if (folders.hasNext()) {
    return folders.next();
  } else {
    return DriveApp.createFolder(folderName);
  }
}
