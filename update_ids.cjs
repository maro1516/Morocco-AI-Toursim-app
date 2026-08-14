const fs = require('fs');

const replacements = {
  // Activity / Place Specifics
  // Atlas Ceramics / Pottery
  '1540871383794-6725dc8ccda3': '1576402450371-3323063cd16e', // Moroccan pottery/plates stall
  '1610701596007-11502861dcfa': '1628186178302-39c8942b0c16', // Zellige Plate
  
  // Tagine pot
  '1589113331629-fd690858e390': '1511690655006-25f052fd4c84', // Tagine cooking

  // Berber Weavers
  '1566838531777-628b0561bb22': '1551694600-4d9154a1be7d', // Rugs in souk
  
  // Beni Ourain Rug
  '1576016773942-3344d959bc91': '1580227187121-6dc6dfabcefe', // Rugs

  // Silk Cushion
  '1584132967334-10e028bd69f7': '1605330833299-92d53c3757bb', // Cushions

  // Luxury Desert Camp
  '1544644181-1484b3fdfc62': '1539020140153-e479b8c22e70', // desert camp

  // Heure Bleue Palais (Essaouira Hotel)
  '1537237061730-1c098939c0ce': '1510252118317-06399121a7df', // Riad inner courtyard
  
  // Kite surfing Essaouira
  '1513038330170-b782402e40d8': '1511216960012-70b925b3faeb', // Let's use a generic water/sea photo if any
  
  // Fes Festival
  '1590073242678-70ee3fc28e8e': '1512621776951-a57141f2eefd', // Fes medina

  // La Tour Hassan Palace
  '1471086569966-db3eebc25a59': '1559586653-909240b90334', // Hassan tower

  // Four seasons casablanca
  '1515286596350-f8bb80d75c87': '1552605804-0391abf83c16',
};

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  Object.keys(replacements).forEach(oldId => {
    const newId = replacements[oldId];
    if (content.includes(`photo-${oldId}`)) {
      content = content.split(`photo-${oldId}`).join(`photo-${newId}`);
      changed = true;
    }
  });
  if (changed) {
    fs.writeFileSync(filePath, content);
    console.log(`Processed ${filePath}`);
  }
}

['constants.tsx', 'src/constants.tsx'].forEach(file => {
  if (fs.existsSync(file)) {
    processFile(file);
  }
});
