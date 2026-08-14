const fs = require('fs');

const replacements = {
  // Cities
  '1539020140153-e479b8c22e70': '1489493887464-4574dc826cc0', // Sahara Dunes 
  '1597212618440-806262de496b': '1553603227-2366aae8e140', // Marrakech Medina
  '1548013146-72479768bbaa': '1552862800-4b476008ab55', // Chefchaouen
  '1627931326466-24e03f0b2405': '1534008897995-28e67a051ee2', // Essaouira Boats
  '1549221193-4a6c8e963c0a': '1583038676239-16068d7118ca', // Fes Tannery
  '1559586653-909240b90334': '1592617637841-45f8a00222a0', // Rabat Kasbah/Hassan Tower
  '1559910369-3924e235c1cf': '1552605804-0391abf83c16', // Casablanca Hassan II Mosque
  '1564507004663-b6dfb3c824d5': '1583853100236-4c478df883ba', // Tangier
  '1570533317800-478630325439': '1594833215239-65d70e4e7ca5', // Agadir
  '1548625361-07973070669d': '1582269926602-0c1fc3459c90', // Ouarzazate Ait Benhaddou

  // Places, Riads & Things
  '1566073771259-6a8506099945': '1537237061730-1c098939c0ce', // Generic Hotel -> Real Riad interior
  '1520250497591-112f2f40a3f4': '1515286596350-f8bb80d75c87', // Generic Hotel -> Another Riad/Moroccan building
  '1601584115197-04ecc0da31d7': '1590408502573-04d440ad8108', // generic -> specific cave/rock
  '1517248135467-4c7edcad34c4': '1551694600-4d9154a1be7d', // Generic restaurant -> Riad patio restaurant
  '1571896349842-33c89424de2d': '1470076892663-af68415eece5', // Cable car Agadir
  '1505118380757-91f5f5632de0': '1513038330170-b782402e40d8', // Surf
  '1549240923-93a2e080e653': '1551806231362-e19ec35e16b9', // Marina/Port Agadir
  '1541971875076-8f97a344446d': '1511216960012-70b925b3faeb', // Atlas Studios / Film setup
  '1509316785289-025f5b846b35': '1576092768241-dec231879fc3', // Oasis / Palmeraie
  '1580227187121-6dc6dfabcefe': '1580227187121-6dc6dfabcefe', // already good
  '1582298538104-fe2e74c27f59': '1540871383794-6725dc8ccda3', // Riad courtyard
  '1485846234645-a62644f84728': '1550937405-728b9b5f5431', // Sahara dunes
  '1512621776951-a57141f2eefd': '1596040033229-a9821ebd058d', // Food tour/ spices
  '1556910103-1c02745aae4d': '1541518763669-27fef04b14ea', // Food making
  '1550966841-3ee7adac1ad0': '1479815777726-5f532f3fcfd4', // General food/restaurant
  '1611082216254-41126ca108f9': '1566838531777-628b0561bb22' // Market Stall decor -> rugs 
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

['constants.tsx', 'imageRegistry.ts', 'src/constants.tsx', 'src/imageRegistry.ts', 'src/App.tsx', 'App.tsx'].forEach(file => {
  if (fs.existsSync(file)) {
    processFile(file);
  }
});
