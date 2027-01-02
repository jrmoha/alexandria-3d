# 004: Shops from photos

Date: 2026-12-26. Approved by Mostafa.

**Problem:** free 2024 photos of Nabi Daniel Street show shops that OSM doesn't have, and names could only come from OSM.

**Decision:** shops are added by hand in `data/overrides.json`, under `places`. Their ids start with `photo/`, and each has the link to its photo.

| Shop | Photo | How sure is the spot |
|---|---|---|
| محمود عقيلة مصطفى (bicycles) | [03](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_03.jpg) | Good: on the corner of a lane, beside Bonbon, which OSM has |
| فواز | [02](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_02.jpg) | The right side of the street, within about 15 m. What it sells is unknown |
| Dody (clothes), قطونيل (clothes) | [02](https://commons.wikimedia.org/wiki/File:El_Nabi_Danial_Street_02.jpg) | The right side and order, but about 20 m too far north: the map has the cathedral's wall where they stand |

**Five more, approved by Mostafa on the same day:**

| Shop | Photo | How sure is the spot |
|---|---|---|
| عويضة (phones) | [Taverna](https://commons.wikimedia.org/wiki/File:Al_Iskandar_Al_Akbar_Street_-_restaurant_Taverna.jpg) | Good: beside Taverna, which OSM has |
| الحلبي (sweets) | [Taverna](https://commons.wikimedia.org/wiki/File:Al_Iskandar_Al_Akbar_Street_-_restaurant_Taverna.jpg) | Good: the next shop after عويضة |
| نظارات لندن (glasses) | [El Saidy](https://commons.wikimedia.org/wiki/File:El_Saidy_Pastry.jpg) | Good: beside El Saidy, which OSM has |
| العمدة | [El Saidy](https://commons.wikimedia.org/wiki/File:El_Saidy_Pastry.jpg) | Good: on the other side of El Saidy. What it sells is unknown |
| كشرى الهرم (koshary and liver) | [Safeya Zaghloul Street 02](https://commons.wikimedia.org/wiki/File:Safeya_Zaghloul_Street_02.jpg) | Fair: only from the photo's own location. The real one is two floors high and stands alone |

**Eleven more, the same day:**

| Shop | Photo | How sure is the spot |
|---|---|---|
| العربية للطيران (Air Arabia), أثار للسياحة | [11](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_11.jpg) | Good: beside Old street, which OSM has |
| IBI (language school), Nasco Travel, Rocca Travel | [06](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_06.jpg) | Good order, on the likely building |
| هنكوك (Hankook tires), K Travel two floors above | [14](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_14.jpg) | Good: the corner building beside Old street. K Travel is only lettering, in `src/scene/landmarks.ts` |
| محمد أحمد (fava beans) | [open, 2021](https://commons.wikimedia.org/wiki/File:Fast_food_restaurant_at_Ramleh_Station,_Alexandria.jpg), [closed, 2024](https://commons.wikimedia.org/wiki/File:Al_Iskandar_Al_Akbar_Street_-_closed_fastfood_restaurant_Foul_Mohamed_Ahmed.jpg) | Good: under the station's roof. Closed in 2024, so its metal door is down |
| قهوة حميدو (café), a second أثار للسياحة | [15](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_15.jpg), [16](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_16.jpg), [17](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_17.jpg) | Good: between ابو ناصر and عزة, which OSM has |
| ديفيليه Défilé (clothes) | [23](https://commons.wikimedia.org/wiki/File:Al_Ghorfa_Al_Togaria_Street_23.jpg) | Fair: only from the camera's place and direction |

**Two more, in the new part of the map:**

| Shop | Photo | How sure is the spot |
|---|---|---|
| هادر Hader (shoes) | [2024](https://commons.wikimedia.org/wiki/File:Shoe_shop_Hader_in_Alexandria.jpg) | Good: from the photo's own location |
| Brazilian Coffee Stores | [behind the bus](https://commons.wikimedia.org/wiki/File:Deutsche_Schule_der_Borromäerinnen_Alexandria_school_bus_in_Sizostris_Street.jpg) | Good: OSM has it as the whole building, and the photo shows which wall |

فيروز and etisalat are in [photo 02](https://commons.wikimedia.org/wiki/File:Al_Shahid_Salah_Moustafa_Street_02.jpg), which looks north-east from the edge of the map, so they stood outside it. Since the map grew they come from OSM.

Elite was here too until batch O. OSM has it as `node/9652132261`, 55 m away, so it was on the map twice.

**One more, in batch P:** العزبى (pharmacy) at the Trianon junction, from street photo 3, which Mostafa may use for looking only. The spot is good: between the old cinema and Baskin Robbins. The photo has no public link, so the shop is in `src/scene/strandPlace.ts` and not in `data/overrides.json`.

Photos: CC BY 4.0, by Marsupium, 18 May 2024, except El Saidy, 3 April 2022. Only names and colors are used, not logos. Mostafa said on 2026-12-26 that more can be added without asking, when a photo clearly shows the name and the spot.

**To undo:** empty `places` in `data/overrides.json` and run `npm run data`.
