const fs = require('fs');

const ID_MAP = {
  // Cities
  "mar-01": "1553603227-2366aae8e140", // Marrakech median
  "fes-02": "1583038676239-16068d7118ca", // Fes tannery
  "chf-03": "1552862800-4b476008ab55", // Chefchaouen
  "mer-04": "1489493887464-4574dc826cc0", // Merzouga dunes
  "ess-05": "1534008897995-28e67a051ee2", // Essaouira Boats
  "rab-06": "1592617637841-45f8a00222a0", // Rabat Kasbah/Hassan Tower
  "cas-07": "1552605804-0391abf83c16", // Casablanca Hassan II Mosque
  "tan-08": "1583853100236-4c478df883ba", // Tangier
  "aga-09": "1594833215239-65d70e4e7ca5", // Agadir
  "ouar-10": "1582269926602-0c1fc3459c90", // Ouarzazate Ait Benhaddou

  // Places - Marrakech
  "p-mar-01": "1544716278-ca5e3f4abd8c", // Moroccan tea
  "p-mar-02": "1507525428034-b723cf961d3e", // Hot air balloon (Cappadocia style, but works)
  
  // Places - Fes
  "p-fes-01": "1596040033229-a9821ebd058d", // spices/food
  
  // Places - Chefchaouen
  "p-chf-01": "1464822759023-fed622ff2c3b", // Hiking
  
  // Places - Merzouga
  "p-mer-01": "1544644181-1484b3fdfc62", // Luxury camp / Berber tent
  
  // Places - Essaouira
  "p-ess-01": "1510252118317-06399121a7df", // Heure bleue / Riad style pool
  "p-ess-02": "1505118380757-91f5f5632de0", // Kite Surfing / Surf
  "p-ess-03": "1533174000220-b49fa0209f28", // Gnaoua / Music / Concert
  
  // Places - Rabat
  "p-rab-01": "1541971875076-8f97a344446d", // Tour Hassan / hotel interior
  "p-rab-02": "1549240923-93a2e080e653", // Kayaking / water
  "p-rab-03": "1576092768241-dec231879fc3", // Dinarjat Restaurant / Riad restaurant
  
  // Places - Casablanca
  "p-cas-01": "1566073771259-6a8506099945", // Four Seasons Hotel
  "p-cas-02": "1559910369-3924e235c1cf", // Hassan II Mosque tour
  "p-cas-03": "1551694600-4d9154a1be7d", // Cafe / Rick's cafe feeling
  
  // Places - Tangier
  "p-tan-01": "1520250497591-112f2f40a3f4", // El Minzah Hotel 
  "p-tan-02": "1601584115197-04ecc0da31d7", // Cave
  "p-tan-03": "1571896349842-33c89424de2d", // Salon bleu / View cafe

  // Places - Agadir
  "p-aga-01": "1570533317800-478630325439", // Sofitel / Agadir resort
  "p-aga-02": "1513038330170-b782402e40d8", // Surf day
  "p-aga-03": "1548625361-07973070669d", // Animals/nature

  // Places - Ouarzazate
  "p-ouar-01": "1511216960012-70b925b3faeb", // Film studio / hotel
  "p-ouar-02": "1582269926602-0c1fc3459c90", // Kasbah tour
  "p-ouar-03": "1509316785289-025f5b846b35", // Oasis

  // Stalls
  "stall-1": "1576402450371-3323063cd16e", // Atlas Ceramics
  "stall-2": "1551694600-4d9154a1be7d", // Berber Weavers
  "p1": "1628186178302-39c8942b0c16",
  "p2": "1511690655006-25f052fd4c84",
  "p3": "1580227187121-6dc6dfabcefe",
  "p4": "1605330833299-92d53c3757bb",

  // Riads
  "riad-01": "1510252118317-06399121a7df", // Riad El Fenn
  "riad-02": "1549221193-4a6c8e963c0a", // Riad Fes / interior architecture
  "riad-03": "1582298538104-fe2e74c27f59", // Riad Kniza

  // Treks
  "trek-01": "1489493887464-4574dc826cc0",
  "trek-02": "1539020140153-e479b8c22e70",

  // Events
  "event-01": "1533174000220-b49fa0209f28",
  "event-02": "1485846234645-a62644f84728",
  "event-03": "1511671782779-c97d3d27a1d4",

  // Food
  "food-01": "1541518763669-27fef04b14ea",
  "food-02": "1556910103-1c02745aae4d",
  "food-03": "1550966841-3ee7adac1ad0"
};

let content = fs.readFileSync('constants.tsx', 'utf8');

// I will parse and replace each image in the objects by searching for their id
function updateImage(id, newImageId) {
  // Regex to find "id": "matchedId", followed eventually by "image": "matchedImage"
  let match = new RegExp(`['"]?id['"]?\\s*:\\s*['"]${id}['"].*?['"]image['"]\\s*:\\s*['"]https://images.unsplash.com/photo-[\\w-]+(\\?.*?)?['"]`, 'gs');
  
  content = content.replace(match, (substring) => {
    return substring.replace(/photo-[\w-]+/, `photo-${newImageId}`);
  });
}

for (let key in ID_MAP) {
  updateImage(key, ID_MAP[key]);
}

// Ensure hero images are also perfect
const heroImages = [
  "1489493887464-4574dc826cc0", // Sahara Gold
  "1553603227-2366aae8e140", // Marrakech
  "1552862800-4b476008ab55", // Blue pearl
  "1534008897995-28e67a051ee2"  // Atlantic breeze
];

let heroIndex = 0;
content = content.replace(/url:\s*['"]https:\/\/images\.unsplash\.com\/photo-[\w-]+(\?.*?)?['"]/g, (substring) => {
    if (heroIndex < heroImages.length) {
      let replacement = substring.replace(/photo-[\w-]+/, `photo-${heroImages[heroIndex]}`);
      heroIndex++;
      return replacement;
    }
    return substring;
});

// Stalls images might not have "id" before "image" if they are structured differently? Let's check format.
// `constants.tsx` uses: id: '1', ... image: '...', 
// Oh wait, stalls use "1" and "2". So ID_MAP has "stall-1" which won't match id: '1'. Let's fix that in regex or id.
updateImage("1", ID_MAP["stall-1"]); // Atlas ceramics
updateImage("2", ID_MAP["stall-2"]); // Berber Weavers

fs.writeFileSync('constants.tsx', content);
console.log("Updated constants.tsx images");
