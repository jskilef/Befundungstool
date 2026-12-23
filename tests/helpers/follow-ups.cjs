'use strict';
/* Follow-up reports for the comparison of measurements (tests/engine/measurements.cjs):
   [name, prior report, current report, expected pairs "old>new" separated by ;]. All invented, no real patients. */
module.exports = [
['CT Thorax Rundherde', `CT Thorax vom 12.03.2025

Klinische Angaben: Z.n. Bronchialkarzinom, Nachsorge.
Technik: Spiral-CT mit 80 ml Kontrastmittel, Schichtdicke 1 mm.
Befund:
Im apikalen rechten Oberlappen ein 8 mm großer, glatt begrenzter Rundherd. Im linken Unterlappen subpleural ein weiterer Rundherd mit 4 mm. Mediastinale Lymphknoten bis 9 mm Kurzachse. Kein Pleuraerguss. Aorta ascendens 38 mm.
Beurteilung:
1. Rundherd im rechten Oberlappen, 8 mm, kontrollbedürftig.
2. Kein Anhalt für ein Lokalrezidiv.`,
`Der vorbeschriebene Rundherd apikal im rechten Oberlappen misst aktuell 11 mm. Unverändert 4 mm messender Rundherd subpleural im linken Unterlappen. Neu aufgetretener Rundherd im Mittellappen, 5 mm. Mediastinale Lymphknoten bis 10 mm Kurzachse. Aorta ascendens mit 38 mm normal weit.`,
'8 mm>11 mm;4 mm>4 mm;9 mm>10 mm;38 mm>38 mm'],
['CT Abdomen Metastasen', `Befund: Leber normal groß. Hypodense Läsion in Segment 7 mit 2,4 x 2,1 cm. Weitere Läsion in Segment 4a, 1,2 cm. Gallenblase steinfrei. DHC 6 mm. Milz 11 cm. Nieren: kortikale Zyste rechts 3,2 cm, links kein Harnstau. Nebennieren unauffällig. Paraaortale Lymphknoten bis 8 mm.
Beurteilung: Zwei Lebermetastasen, die größere in Segment 7 mit 2,4 cm.`,
`Leber: Die Metastase in Segment 7 ist mit 1,8 x 1,5 cm größenregredient. Metastase in Segment 4a jetzt 8 mm. Keine neuen Herde.
Milz: 11 cm, homogen.
Nieren: Zyste der rechten Niere 3,3 cm.
Lymphknoten: Paraaortal bis 7 mm.`,
'2,4 x 2,1 cm>1,8 x 1,5 cm;1,2 cm>8 mm;11 cm>11 cm;3,2 cm>3,3 cm;8 mm>7 mm'],
['BAA', `Bauchaortenaneurysma infrarenal mit einem maximalen Querdurchmesser von 47 mm. Wandständiger Thrombus. A. iliaca communis rechts 14 mm, links 13 mm.`,
`Infrarenales Aneurysma der Bauchaorta, Querdurchmesser max. 51 mm. Keine Dissektion. A. iliaca communis rechts 15 mm, links 13 mm.`,
'47 mm>51 mm;14 mm>15 mm;13 mm>13 mm'],
['cCT SDH', `Subduralhämatom links frontoparietal mit einer Breite von 12 mm. Mittellinienverlagerung nach rechts um 6 mm.`,
`Das bekannte Subduralhämatom links frontoparietal ist auf 7 mm Breite rückläufig. Die Mittellinienverlagerung nach rechts beträgt noch 2 mm.`,
'12 mm>7 mm;6 mm>2 mm'],
['Schilddrüse', `Schilddrüse rechts: Volumen 12 ml. Im mittleren Drittel echoarmer Knoten, 14 x 9 x 11 mm, TI-RADS 4.
Schilddrüse links: Volumen 9 ml. Zyste kaudal 6 mm.`,
`Rechter Schilddrüsenlappen 13 ml. Echoarmer Knoten im mittleren Drittel, 15 x 10 x 11 mm.
Linker Schilddrüsenlappen 9 ml. Zyste kaudal, 6 mm.`,
'12 ml>13 ml;14 x 9 x 11 mm>15 x 10 x 11 mm;9 ml>9 ml;6 mm>6 mm'],
['Pleura Röntgen', `Rechtsseitiger Pleuraerguss, lateral ca. 3 cm. Pneumothorax links apikal mit einer Saumbreite von 15 mm.`,
`Pleuraerguss rechts, ca. 1,5 cm. Apikaler Pneumothorax links, Saumbreite 8 mm.`,
'ca. 3 cm>ca. 1,5 cm;15 mm>8 mm'],
['Urolithiasis', `Konkrement im rechten proximalen Harnleiter, 6 x 4 mm, mit Harnstau. Kelchkonkrement linke Niere 3 mm.`,
`Das Konkrement liegt jetzt im distalen Harnleiter rechts, 6 x 4 mm. Kelchkonkrement der linken Niere, 4 mm.`,
'3 mm>4 mm'],
['MRT Kopf', `Raumforderung im rechten Kleinhirnbrückenwinkel, 18 x 12 mm, vereinbar mit Vestibularisschwannom. Meningeom an der Falx links frontal, 11 mm.`,
`Vestibularisschwannom rechts im Kleinhirnbrückenwinkel mit 19 x 12 mm. Falxmeningeom links frontal unverändert 11 mm.`,
'18 x 12 mm>19 x 12 mm;11 mm>11 mm'],
['Mamma', `Rechte Mamma: Bei 10 Uhr echoarmer Herdbefund, 9 x 7 mm. Linke Mamma: Zyste bei 3 Uhr, 12 mm.`,
`Rechte Mamma:
Herdbefund bei 10 Uhr, 9 x 8 mm.
Linke Mamma:
Zyste bei 3 Uhr 15 mm. Zweite Zyste bei 6 Uhr, 5 mm.`,
'9 x 7 mm>9 x 8 mm;12 mm>15 mm'],
['LWS', `L4/5: Mediolateraler Bandscheibenvorfall rechts, 7 mm, mit Kompression der Wurzel L5 rechts.
L5/S1: Protrusion 3 mm.
Hämangiom in LWK 2, 14 mm.`,
`L4/5: Bandscheibenvorfall rechts mediolateral, nur noch 4 mm.
L5/S1: Unveränderte Protrusion, 3 mm.
Bekanntes Hämangiom LWK 2, 14 mm.`,
'7 mm>4 mm;3 mm>3 mm;14 mm>14 mm'],
['Pankreas', `Zystische Läsion im Pankreaskorpus, 15 mm, mit Verbindung zum Gang. Pankreasgang 3 mm. DHC 7 mm. Leberzyste Segment 2, 9 mm.`,
`IPMN im Pankreaskorpus, jetzt 18 mm. Ductus pancreaticus 5 mm. DHC 7 mm. Zyste Segment II unverändert 9 mm.`,
'15 mm>18 mm;3 mm>5 mm;7 mm>7 mm;9 mm>9 mm'],
['Prostata', `Prostata mit 55 ml vergrößert. PI-RADS-4-Läsion in der peripheren Zone rechts basal, 9 mm. Restharn 40 ml.`,
`Prostatavolumen 60 ml. Läsion rechts basal in der peripheren Zone, 11 mm. Restharn 90 ml.`,
'55 ml>60 ml;9 mm>11 mm;40 ml>90 ml'],
['Multiple Lunge', `Multiple Lungenmetastasen beidseits, die größte im rechten Unterlappen mit 21 mm. Größter Herd links im Oberlappen 13 mm.`,
`Multiple Lungenmetastasen beidseits, rückläufig. Die größte im rechten Unterlappen misst 14 mm, links im Oberlappen 9 mm.`,
'21 mm>14 mm;13 mm>9 mm'],
['Lymphom', `Zervikale Lymphknoten beidseits bis 2,5 cm. Axilläre Lymphknoten rechts bis 3 cm, links bis 1,8 cm. Mediastinaler Bulk 9 x 7 cm. Milz 16 cm.`,
`Zervikale Lymphknoten beidseits nur noch bis 1 cm. Axillär rechts bis 1,2 cm, links bis 0,8 cm. Mediastinaler Bulk 4 x 3 cm. Milz jetzt 12 cm.`,
'2,5 cm>1 cm;3 cm>1,2 cm;1,8 cm>0,8 cm;9 x 7 cm>4 x 3 cm;16 cm>12 cm'],
['Gyn', `Uterus 8 x 5 x 4 cm. Myom an der Vorderwand, 3 cm. Endometrium 9 mm. Ovarialzyste links, 4,2 cm.`,
`Uterus 8 x 5 x 4 cm. Vorderwandmyom 3,4 cm. Endometrium 5 mm. Linkes Ovar mit Zyste von 2 cm.`,
'8 x 5 x 4 cm>8 x 5 x 4 cm;3 cm>3,4 cm;9 mm>5 mm;4,2 cm>2 cm'],
['Mehrere Rundherde gleicher Lappen', `Im rechten Oberlappen zwei Rundherde, 6 mm (Bild 34) und 9 mm (Bild 51). Im linken Oberlappen ein Rundherd mit 5 mm.`,
`Die beiden Rundherde im rechten Oberlappen messen jetzt 7 mm und 12 mm. Rundherd linker Oberlappen konstant 5 mm.`, '5 mm>5 mm'],
['Einer verschwunden', `Rundherd rechter Unterlappen 7 mm. Rundherd rechter Mittellappen 5 mm.`,
`Rundherd im rechten Mittellappen nicht mehr nachweisbar. Im rechten Unterlappen Rundherd mit 9 mm.`, '7 mm>9 mm'],
['Nebenniere', `Raumforderung der linken Nebenniere, 28 x 22 mm, nativ 8 HE, passend zu einem Adenom. Rechte Nebenniere schlank.`,
`Bekanntes Adenom der linken Nebenniere, aktuell 29 x 22 mm. Rechte Nebenniere weiterhin schlank.`, '28 x 22 mm>29 x 22 mm'],
['Leber mehrere', `Multiple Leberzysten, die größte in Segment 8 mit 4,5 cm. Hämangiom in Segment 6, 2,2 cm.`,
`Bekannte Leberzysten, die größte unverändert 4,5 cm im Segment 8. Hämangiom Segment 6 mit 2,1 cm. In Segment 5 neue hypodense Läsion von 1,4 cm.`, '4,5 cm>4,5 cm;2,2 cm>2,1 cm'],
['HCC', `HCC in Segment 5/8, 3,8 cm. Aszites perihepatisch. Pfortader 14 mm. Milz mit 15 cm vergrößert.`,
`Z.n. TACE. Das HCC in Segment 5/8 misst 3,1 cm, davon vital 1,2 cm. Pfortader 14 mm weit. Splenomegalie, 16 cm.`, '14 mm>14 mm;3,8 cm>3,1 cm;15 cm>16 cm'],
['Knie', `Rechtes Knie: Baker-Zyste 4,2 x 1,8 cm. Knorpeldefekt am medialen Femurkondylus, 8 mm.`,
`Baker-Zyste rechts 3 x 1,2 cm. Knorpeldefekt medialer Femurkondylus rechts, 10 mm.`, '4,2 x 1,8 cm>3 x 1,2 cm;8 mm>10 mm'],
['Schulter', `Ruptur der Supraspinatussehne rechts mit einer Retraktion von 15 mm. Bursitis.`,
`Bekannte Ruptur der Supraspinatussehne rechts, Retraktion jetzt 25 mm.`, '15 mm>25 mm'],
['Fraktur Radius', `Distale Radiusfraktur links, dorsal um 4 mm disloziert.`, `Distale Radiusfraktur links nach Osteosynthese, keine Dislokation. Schraubenlänge 18 mm.`, ''],
['Aorta mehrere Höhen', `Aortenwurzel 41 mm. Aorta ascendens 47 mm. Aortenbogen 34 mm. Aorta descendens 28 mm. Truncus pulmonalis 30 mm.`,
`Aortenwurzel 42 mm, Aorta ascendens 49 mm, Aortenbogen 34 mm, Aorta descendens 29 mm. Truncus pulmonalis 31 mm.`, '41 mm>42 mm;47 mm>49 mm;34 mm>34 mm;28 mm>29 mm;30 mm>31 mm'],
['Hirnmetastasen', `Kontrastmittelaufnehmende Raumforderung links frontal, 22 x 18 mm, mit Ödem. Kleinere Läsion rechts zerebellär, 6 mm.`,
`Metastase links frontal nach Radiatio regredient, 12 x 9 mm. Metastase rechts zerebellär 6 mm. Neue Metastase rechts parietal 4 mm.`, '22 x 18 mm>12 x 9 mm;6 mm>6 mm'],
['Seitenwechsel im Satz', `Pleuraerguss links 4 cm mit angrenzender Kompressionsatelektase, rechts 1 cm.`,
`Pleuraerguss rechts jetzt 2,5 cm, links nur noch 2 cm.`, '4 cm>2 cm;1 cm>2,5 cm'],
['Niere Tumor', `Raumforderung am Unterpol der rechten Niere, 3,4 cm, kontrastmittelaufnehmend. Zyste am Oberpol rechts, 2 cm. Rechte Niere 11 cm Längsdurchmesser.`,
`Raumforderung rechter Nierenunterpol 3,9 cm. Zyste rechter Nierenoberpol 2 cm.`, '3,4 cm>3,9 cm;2 cm>2 cm'],
['Lymphknoten Staging', `Lymphknoten paratracheal rechts 13 mm, infrakarinal 18 mm, hilär links 11 mm.`,
`Lymphknoten paratracheal rechts 8 mm, infrakarinal 10 mm, hilär links 7 mm.`, '13 mm>8 mm;18 mm>10 mm;11 mm>7 mm'],
['Nur in Beurteilung', `Befund: Herdbefund im rechten Oberlappen wie beschrieben.
Beurteilung: Suspekter Rundherd im rechten Oberlappen, 14 mm.`, `Befund: Rundherd im rechten Oberlappen, 17 mm.
Beurteilung: Größenprogredienter Rundherd im rechten Oberlappen, 1,7 cm.`, '14 mm>17 mm'],
['Unterschiedliche Angaben im Vorbefund', `Befund: Rundherd im rechten Oberlappen, 14 mm.
Beurteilung: Rundherd rechter Oberlappen, 11 mm.`, `Rundherd im rechten Oberlappen, 17 mm.`, ''],
['Appendix', `Appendix 5 mm, unauffällig. Freie Flüssigkeit im Douglas-Raum 2 cm.`, `Appendix mit 9 mm verdickt. Freie Flüssigkeit im Douglas-Raum, 3 cm.`, '5 mm>9 mm;2 cm>3 cm'],
['Hüfte', `Gelenkerguss im rechten Hüftgelenk, 8 mm. Linkes Hüftgelenk ohne Erguss.`, `Hüftgelenkserguss rechts 4 mm, links kein Erguss.`, '8 mm>4 mm'],
['HWS', `HWK 5/6: Protrusion 3 mm. HWK 6/7: Bandscheibenvorfall links, 5 mm. Spinalkanal 11 mm.`, `HWK 5/6: Protrusion 3 mm.
HWK 6/7: Vorfall links, 4 mm.`, '3 mm>3 mm;5 mm>4 mm'],
['Englisch', `FINDINGS: 7 mm nodule in the left lower lobe. Enlarged subcarinal lymph node measuring 16 mm. Simple cyst in the right kidney, 3.1 cm.
IMPRESSION: Left lower lobe nodule, 7 mm.`, `Left lower lobe nodule now measures 9 mm. Subcarinal lymph node decreased to 11 mm. Right renal cyst unchanged at 3.1 cm.`, '7 mm>9 mm;16 mm>11 mm;3.1 cm>3.1 cm'],
['Verschiedene Untersuchung', `Schilddrüse: Knoten rechts 12 mm. Isthmus 4 mm.`, `CT Thorax: Rundherd rechts 9 mm. Herz normal groß.`, ''],
['Hernie', `Nabelhernie mit einer Bruchlücke von 2 cm. Leistenhernie rechts, Bruchpforte 1,5 cm.`, `Nabelhernie, Bruchlücke 2,4 cm. Leistenhernie rechts mit Bruchpforte von 1,5 cm.`, '2 cm>2,4 cm;1,5 cm>1,5 cm'],
['Abszess', `Abszess im rechten Leberlappen, 6 x 5 cm. Drainage einliegend.`, `Abszess rechter Leberlappen nach Drainage 2,5 x 2 cm. Rechtsseitiger Pleuraerguss 2 cm.`, '6 x 5 cm>2,5 x 2 cm'],
['Röntgen Thorax Intensiv', `ZVK von rechts jugulär, Spitze 3 cm unterhalb der Karina. Tubus 5 cm oberhalb der Karina. Pleuraerguss rechts basal, ca. 4 cm.`,
`ZVK unverändert. Tubus nun 3 cm oberhalb der Karina. Rechtsseitiger Pleuraerguss rückläufig auf 2 cm. Neuer Pneumothorax links, 12 mm.`, 'ca. 4 cm>2 cm'],
['Kolonkarzinom Staging', `Wandverdickung des Sigmas auf 14 mm über eine Länge von 5 cm. Perikolische Lymphknoten bis 7 mm. Leber: In Segment 6 hypodense Raumforderung, 17 mm. In Segment 2 Zyste, 11 mm.`,
`Z.n. Sigmaresektion. Lokal kein Rezidiv. Leber: Raumforderung in Segment 6 mit 24 mm progredient. Weitere Raumforderung in Segment 8, 9 mm. Zyste in Segment 2 idem, 11 mm.`, '17 mm>24 mm;11 mm>11 mm'],
['Lunge Segmente beidseits', `Rundherde: rechts Segment 3, 5 mm; rechts Segment 8, 7 mm; links Segment 6, 4 mm.`,
`Rundherd rechts im Segment 3 mit 5 mm. Rundherd rechts Segment 8 jetzt 10 mm. Der Rundherd links in Segment 6 ist nicht mehr abgrenzbar.`, '5 mm>5 mm;7 mm>10 mm'],
['Zwei Zysten gleiche Niere', `Zysten der linken Niere: Oberpol 2,3 cm, Unterpol 4 cm. Rechte Niere mit einem Konkrement von 5 mm.`,
`Linke Niere mit zwei Zysten, 4,1 cm und 2,3 cm. Rechte Niere: 7 mm großes Konkrement im Nierenbecken.`, '5 mm>7 mm'],
['Hypophyse', `Mikroadenom der Hypophyse links, 6 mm. Hypophysenstiel mittelständig.`, `Hypophysenadenom links mit 8 mm. Chiasma nicht komprimiert.`, '6 mm>8 mm'],
['Weichteile', `Subkutanes Lipom am rechten Oberschenkel, 5,2 cm. Inguinale Lymphknoten rechts bis 12 mm.`, `Lipom rechter Oberschenkel 5,3 cm. Lymphknoten rechts inguinal bis 9 mm.`, '5,2 cm>5,3 cm;12 mm>9 mm'],
['Aneurysma Kopf', `Aneurysma der A. communicans anterior, 5 mm. Aneurysma der A. cerebri media links, 3 mm.`, `Aneurysma der A. cerebri media links unverändert 3 mm. Gecoiltes Aneurysma der A. communicans anterior.`, '3 mm>3 mm'],
['Osteoporose', `Sinterung von BWK 12, Höhe ventral 14 mm. Hämangiom in BWK 9, 11 mm.`, `BWK 12 Sinterungsfraktur, Höhe ventral 11 mm. BWK 9 mit Hämangiom, 11 mm.`, '14 mm>11 mm;11 mm>11 mm'],
['Impression mit Rundung', `Befund: Raumforderung im rechten Unterlappen, 31 x 27 mm. Satellitenherd rechter Unterlappen 6 mm.
Beurteilung: Bekannter Tumor im rechten Unterlappen, ca. 3 cm.`, `Raumforderung rechter Unterlappen 35 x 30 mm. Satellitenherd 6 mm.`, ''],
['Leiste', `Hämatom rechte Leiste, 6 x 3 cm. A. femoralis communis rechts 9 mm.`, `Hämatom in der rechten Leiste deutlich kleiner, 3 x 1 cm.`, '6 x 3 cm>3 x 1 cm'],
['Schilddrüse Knoten mehrere', `Knoten rechts kranial 8 mm. Knoten rechts kaudal 15 mm. Knoten links 11 mm.`, `Knoten rechts kaudal 18 mm. Knoten rechts kranial 8 mm. Knoten im Isthmus 5 mm.`, '15 mm>18 mm;8 mm>8 mm'],
['Milz und Leber Größe', `Hepatomegalie mit 18 cm in der MCL. Milz 13 x 5 cm.`, `Leber 17 cm in der MCL. Milz 14 x 5 cm.`, '18 cm>17 cm;13 x 5 cm>14 x 5 cm'],
['Rückbezug', `Am Oberpol der rechten Niere findet sich eine Raumforderung. Diese misst 4,2 x 3,9 cm. Sie nimmt inhomogen Kontrastmittel auf.`, `Bekannte Raumforderung am Oberpol der rechten Niere. Aktuell 4,8 x 4,1 cm.`, '4,2 x 3,9 cm>4,8 x 4,1 cm'],
['Veränderung in Worten', `Rundherd im linken Oberlappen, 12 mm.`, `Der Rundherd im linken Oberlappen hat um 4 mm zugenommen und misst jetzt 16 mm.`, '12 mm>16 mm'],
['Früher noch früher', `Rundherd im linken Oberlappen, 12 mm, 2023 noch 9 mm.`, `Rundherd linker Oberlappen 12 mm, zuvor 12 mm, initial 9 mm.`, '12 mm>12 mm'],
['Mamma MRT', `Rechte Mamma oben außen: Herd, 14 mm. Rechte Mamma unten innen: Fibroadenom, 9 mm. Lymphknoten axillär rechts 8 mm.`, `Rechte Mamma oben außen: Herd nach Chemotherapie nur noch 6 mm. Fibroadenom unten innen rechts, 9 mm.`, '14 mm>6 mm;9 mm>9 mm'],
['Ureter gewandert', `Konkrement im pyeloureteralen Übergang links, 8 mm. Nierenbecken links 22 mm.`, `Konkrement im linken distalen Ureter, 8 mm. Nierenbecken links 14 mm.`, '22 mm>14 mm'],
['Perikard und Pleura', `Perikarderguss 8 mm. Pleuraergüsse beidseits, rechts 3 cm, links 2 cm.`, `Perikarderguss 15 mm. Pleuraerguss links 2 cm. Rechts kein Erguss mehr.`, '8 mm>15 mm;2 cm>2 cm'],
['Venen', `V. saphena magna rechts 6 mm, links 9 mm. Baker-Zyste links, 3 cm.`, `V. saphena magna rechts 6 mm, links 5 mm. Baker-Zyste links 2 cm.`, '6 mm>6 mm;9 mm>5 mm;3 cm>2 cm'],
['CT Hals', `Raumforderung am linken Zungengrund, 28 mm. Lymphknoten Level II links 19 mm, Level III links 11 mm.`, `Zungengrundtumor links 15 mm. Lymphknoten Level II links 10 mm. Lymphknoten Level III links 11 mm.`, '28 mm>15 mm;19 mm>10 mm;11 mm>11 mm'],
['Spinalkanal', `LWK 4/5: Spinalkanalstenose, sagittal 8 mm. LWK 3/4: Spinalkanal sagittal 11 mm.`, `LWK 3/4: Spinalkanal sagittal 11 mm.
LWK 4/5: Zustand nach Dekompression, Spinalkanal sagittal 13 mm.`, '11 mm>11 mm;8 mm>13 mm'],
['Kontrolle anderer Körperteil', `CT Abdomen: Raumforderung im Pankreaskopf 3 cm. Leberzyste 2 cm.`, `CT Schädel: Raumforderung links temporal 2 cm.`, ''],
['Neu neben alt', `Metastase im rechten Oberlappen, 9 mm.`, `Metastase im rechten Oberlappen, 9 mm. Neue Metastase im rechten Oberlappen, 5 mm, sowie im linken Unterlappen, 7 mm.`, '9 mm>9 mm'],
['Diktat klein', `rundherd rechter unterlappen 8 mm. zyste leber segment 5 2 cm.`, `rundherd rechter unterlappen 9 mm. leberzyste segment 5 2 cm.`, '8 mm>9 mm;2 cm>2 cm'],
['Bronchus', `Tumor am linken Hilus, 45 x 38 mm, mit Ummauerung des Oberlappenbronchus. Lymphknoten subkarinal 21 mm.`, `Tumor linkshilär nun 30 x 25 mm. Subkarinaler Lymphknoten 12 mm.`, '45 x 38 mm>30 x 25 mm;21 mm>12 mm'],
['Thymom', `Raumforderung im vorderen Mediastinum, 5,1 x 3,2 cm. Aorta ascendens 36 mm. Kleiner Rundherd im linken Unterlappen basal, 4 mm.`,
`Bekannte Raumforderung im vorderen Mediastinum, unverändert 5,1 x 3,3 cm. Der Rundherd links basal im Unterlappen misst 4 mm. Aorta ascendens 37 mm.`, '5,1 x 3,2 cm>5,1 x 3,3 cm;4 mm>4 mm;36 mm>37 mm'],
['Hydrozephalus', `Seitenventrikel erweitert, Weite des dritten Ventrikels 14 mm. Hygrom rechts frontal, 9 mm.`,
`Dritter Ventrikel 11 mm weit. Hygrom rechts frontal 5 mm.`, '14 mm>11 mm;9 mm>5 mm'],
['Morbus Crohn', `Wandverdickung des terminalen Ileums auf 9 mm. Mesenteriale Lymphknoten bis 11 mm. Abszess im rechten Unterbauch 3,4 x 2,2 cm.`,
`Terminales Ileum mit einer Wanddicke von 5 mm. Mesenteriale Lymphknoten bis 8 mm. Abszess im rechten Unterbauch nicht mehr nachweisbar.`, '9 mm>5 mm;11 mm>8 mm'],
['Karotis Duplex', `Schilddrüse rechts Knoten 9 mm. ACI rechts: Plaque mit einer Dicke von 3 mm. IMT rechts 0,9 mm.`,
`IMT rechts 1,0 mm. ACI rechts Plaque, 3,5 mm. Schilddrüsenknoten rechts 9 mm.`, '9 mm>9 mm;3 mm>3,5 mm;0,9 mm>1,0 mm'],
['Achillessehne', `Achillessehne rechts verdickt auf 11 mm. Haglund-Exostose. Erguss im oberen Sprunggelenk rechts 4 mm.`,
`Achillessehne rechts 9 mm. Kein Erguss im oberen Sprunggelenk.`, '11 mm>9 mm'],
['Sarkoidose', `Bihiläre Lymphadenopathie, rechts hilär 24 mm, links hilär 19 mm. Paratracheal rechts 17 mm.`,
`Lymphknoten rechts hilär 15 mm, links hilär 12 mm, paratracheal rechts 9 mm.`, '24 mm>15 mm;19 mm>12 mm;17 mm>9 mm'],
['Nierentransplantat', `Transplantatniere in der rechten Fossa iliaca, 11,5 cm. Lymphozele kaudal, 4 x 3 cm. Nierenbecken 9 mm.`,
`Transplantatniere rechts, 11,8 cm. Lymphozele kaudal 2,5 x 2 cm. Nierenbecken 4 mm.`, '4 x 3 cm>2,5 x 2 cm;9 mm>4 mm'],
['Glioblastom', `Randständig anreichernde Raumforderung rechts temporal, 42 x 35 x 30 mm. Mittellinienverlagerung nach links um 9 mm.`,
`Resektionshöhle rechts temporal, 38 x 30 mm. Knotige Anreicherung am dorsalen Rand der Höhle, 12 mm. Keine Mittellinienverlagerung.`, ''],
['Zwei Beurteilungen', `Rundherd im rechten Mittellappen, 6 mm, und im rechten Unterlappen, 6 mm. Beurteilung: Zwei 6 mm große Rundherde rechts.`,
`Rundherd rechter Unterlappen 9 mm. Rundherd rechter Mittellappen 6 mm.`, '6 mm>9 mm;6 mm>6 mm'],
['Ovar', `Rechtes Ovar 3,1 x 2 cm. Linkes Ovar mit septierter Zyste, 5,6 x 4,8 cm. Endometrium 11 mm. Freie Flüssigkeit 1 cm.`,
`Rechtes Ovar 3 x 2 cm. Zyste im linken Ovar 6,4 x 5 cm. Endometrium 6 mm.`, '3,1 x 2 cm>3 x 2 cm;5,6 x 4,8 cm>6,4 x 5 cm;11 mm>6 mm'],
['Handgelenk', `Ganglion dorsal am linken Handgelenk, 14 x 8 mm. SL-Spalt links 2 mm.`, `Dorsales Ganglion linkes Handgelenk 18 x 9 mm. SL-Distanz links 3 mm.`, '14 x 8 mm>18 x 9 mm'],
['Englisch lang', `There is an infrarenal abdominal aortic aneurysm measuring 5.2 cm. The common bile duct measures 8 mm. Hemangioma in segment 7, 2.3 cm. Right pleural effusion, up to 3 cm.`,
`Infrarenal abdominal aortic aneurysm, now 5.6 cm. Common bile duct 8 mm. Unchanged hemangioma in segment 7, 2.3 cm. Interval resolution of the right effusion. New left lower lobe nodule, 6 mm.`, '5.2 cm>5.6 cm;8 mm>8 mm;2.3 cm>2.3 cm'],
['Kreuzweise', `Rundherd rechter Oberlappen 5 mm. Rundherd linker Oberlappen 9 mm. Lymphknoten rechts hilär 9 mm.`, `Lymphknoten links hilär 9 mm. Rundherd im linken Unterlappen 5 mm.`, '']
];
