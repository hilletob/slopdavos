import { keepTidy, tidies, tidyBetween, tidyIfDue, tidyMemory } from './tidy-memory.js';
import { getLanguage, setLocalizedText, setTextDress, t } from './i18n.js';
import * as THREE from 'three/webgpu';
import './fast-bounds.js';
import { pass, mrt, output, normalView, positionView, metalness, roughness, vec2, vec3, smoothstep } from 'three/tsl';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { createPostProcessing } from './post-processing.js';
import { loadSurfaces } from './surface-textures.js';
import { createAmbientOcclusion } from './ambient-occlusion.js';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import { getLocationLabel, isTypingInField, ROADS, TOWN_LANDMARKS, TELEPORT_LOCATIONS } from './city-config.js';
import { buildCityGrid, packTreeSites, parkTreeSites } from './city-grid.js';
import { buildLandmarks } from './landmarks.js';
import { buildCityBlocks } from './buildings.js';
import { streamSwissBuildings } from './swissbuildings3d.js';
import { drapeTerrainOrthophotos, setGroundCoverage } from './swissimage.js';
import { buildSurroundings } from './surroundings.js';
import { buildTrams } from './trams.js';
import { buildRhB } from './rhb.js';
import { buildTunnels } from './tunnels.js';
import { seehornColliders } from './seehorn-gallery.js';
import { buildVBD } from './vbd.js';
import { buildLevelCrossings } from './level-crossings.js';
import { createWinterScenery } from './winter-scenery.js';
import { buildCrossCountry } from './cross-country.js';
import { createSkiBodies, roadBodies } from './ski-avoid.js';
import { buildSkiTheft } from './ski-theft.js';
import { createAnnouncements } from './announcements.js';
import { createDispatch } from './radio.js';
import { buildFlowTrail } from './flow-trail-world.js';
import { buildSnowPark } from './snow-park.js';
import { buildWinterHikers } from './winter-hikers.js';
import { buildGolf, golfReach } from './golf.js';
import { buildHelipad, HELIPAD } from './helipad.js';
import { createSurround } from './surround-reflections.js';
import { buildWinterSports } from './winter-sports.js';
import { buildSnowfall } from './snowfall.js';
import { buildRainfall } from './rainfall.js';
import { buildLightning } from './lightning.js';
import { createWeather, weatherSwitch, weatherText } from './weather.js';
import { msg } from './messages.js';
import { buildStreams, buildStreamsCalmly } from './streams.js';
import { buildShops } from './shops.js';
import { buildBergbahnen, FUNICULAR_CONTROLS } from './bergbahnen.js';
import { LIFT_CONTROLS, TRAM_CONTROLS } from './lift-lines.js';
import { createLiftRides, liftLines } from './lift-rides.js';
import { liftOpen } from './lift-hours.js';
import { createLiftFigure } from './lift-figure.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { buildAirObstacles } from './air-obstacles.js';
import { buildAvalancheBarriers } from './avalanche-barriers.js';
import { buildTourRoutes } from './tour-routes.js';
import { namesOverlay, createSummitLabels } from './names.js';
import { buildParking, bindParkedCars, stepParkedCars } from './parking.js';
import { createParkingTraffic } from './parking-traffic.js';
import { buildTrafficSigns } from './traffic-signs.js';
import { buildDetailHouses } from './detail-houses.js';
import { buildLandmarkBuildings } from './landmark-buildings.js';
import { buildPfadiheim } from './pfadiheim.js';
import { buildParkedResurfacers } from './missions-rink.js';
import { buildSpital } from './spital.js';
import { buildSamd } from './samd.js';
import { buildKongressHotel } from './kongress-hotel.js';
import { buildBerufsfachschule } from './berufsfachschule.js';
import { buildKirchnerMuseum } from './kirchner-museum.js';
import { buildCentralSporthotel } from './central-sporthotel.js';
import { buildSeehof } from './seehof.js';
import { buildAmeron } from './ameron.js';
import { buildSchweizerhof } from './schweizerhof.js';
import { buildHiltonGardenInn } from './hilton-garden-inn.js';
import { buildMeierhof } from './meierhof.js';
import { buildMontana } from './montana.js';
import { buildSportHotelParsenn } from './sport-hotel-parsenn.js';
import { buildSymondPark } from './symondpark.js';
import { buildBuendnerhof } from './buendnerhof.js';
import { buildHotelPostMorosani } from './hotel-post-morosani.js';
import { buildGrischa } from './grischa.js';
import { buildCasaBellina } from './casa-bellina.js';
import { buildStTheodul } from './st-theodul.js';
import { buildTurmhotelVictoria } from './turmhotel-victoria.js';
import { buildGredighaus } from './gredighaus.js';
import { buildVillaVecchia } from './villa-vecchia.js';
import { buildSchneiders } from './schneiders.js';
import { buildHotelAltePost } from './hotel-alte-post.js';
import { buildHausFrohsinn } from './haus-frohsinn.js';
import { buildSchneidersChalet } from './schneiders-chalet.js';
import { buildPischa } from './pischa.js';
import { buildWeber } from './weber.js';
import { buildMigrosDorf } from './migros-dorf.js';
import { buildSparDorf } from './spar-dorf.js';
import { buildBubenbrunnen } from './bubenbrunnen.js';
import { buildParsennbahnTal } from './parsennbahn-tal.js';
import { buildFeuerwehrDorf } from './feuerwehr-dorf.js';
import { buildParsennGada } from './parsenn-gada.js';
import { buildTalstrasseBlock } from './talstrasse-block.js';
import { buildTalstrasseChalet } from './talstrasse-chalet.js';
import { buildFelina } from './felina.js';
import { buildKuenzli } from './kuenzli.js';
import { buildSunnabelle } from './sunnabelle.js';
import { buildDuchliStall } from './duchli-stall.js';
import { buildDavosBiogas } from './davos-biogas.js';
import { buildSolariapark } from './solariapark.js';
import { buildEttingerSport } from './ettinger-sport.js';
import { buildSeeliPark } from './seeli-park.js';
import { buildHardRockHotel } from './hard-rock-hotel.js';
import { buildTinzenblick } from './tinzenblick.js';
import { buildPauluskirche } from './pauluskirche.js';
import { buildSchweizerhaus } from './schweizerhaus.js';
import { buildFegDavos } from './feg-davos.js';
import { buildPischaTerminal } from './pischa-terminal.js';
import { buildClubHotel } from './club-hotel.js';
import { buildBristol } from './bristol.js';
import { buildHofmaenner } from './hofmaenner.js';
import { buildEuropeBlock } from './europe-block.js';
import { buildPromenadeMansard } from './promenade-mansard.js';
import { buildClubHotelTower } from './club-hotel-tower.js';
import { buildKlinikTsh, buildValbella, buildGkb, buildDavoserhof, buildCasaAlberti, buildNeubautenPlatz, buildNeubautenDorf, buildNeubautenOst, buildWerkhoefe } from './photo-blocks.js';
import { buildDischmaRowA } from './dischma-row-a.js';
import { buildDischmaRowB } from './dischma-row-b.js';
import { buildSchulenPlatz } from './schulen-platz.js';
import { buildGreenRoofs } from './green-roofs.js';
import { buildSolarRoof } from './solar-roof.js';
import { buildPromenadePlatz } from './promenade-platz.js';
import { buildPromenadeDorf } from './promenade-dorf.js';
import { buildPromenadeNord } from './promenade-nord.js';
import { buildPromenadeMitte } from './promenade-mitte.js';
import { buildTalstrasse2 } from './talstrasse-2.js';
import { buildTalstrasse1 } from './talstrasse-1.js';
import { buildTalstrasse3 } from './talstrasse-3.js';
import { buildTalstrasse4 } from './talstrasse-4.js';
import { buildMattastrasse1 } from './mattastrasse-1.js';
import { buildMattastrasse2 } from './mattastrasse-2.js';
import { buildObereStrasse2 } from './obere-strasse-2.js';
import { buildObereStrasse1 } from './obere-strasse-1.js';
import { buildEttingerPlatz } from './ettinger-platz.js';
import { buildSchuleBuenda } from './schule-buenda.js';
import { buildPromenadeWest } from './promenade-west.js';
import { buildPromenadePlatzNord } from './promenade-platz-nord.js';
import { buildPromenadeMitte2 } from './promenade-mitte-2.js';
import { buildPromenadePlatz2 } from './promenade-platz-2.js';
import { buildPromenadeDorfNord } from './promenade-dorf-nord.js';
import { buildAltePost } from './alte-post.js';
import { buildPostCoop } from './post-coop.js';
import { buildStJohann } from './st-johann.js';
import { buildRaetiaCenter } from './raetia-center.js';
import { buildBelvedere } from './belvedere.js';
import { buildMarienkirche } from './marienkirche.js';
import { buildBhfWest } from './bhf-west.js';
import { buildJakobshornBerg } from './jakobshorn-berg.js';
import { buildWeissfluhjoch } from './weissfluhjoch.js';
import { buildJschalp } from './jschalp.js';
import { buildSchatzalp } from './schatzalp.js';
import { buildSchatzalpSolarien } from './schatzalp-solarien.js';
import { buildSchatzalpBergstation } from './schatzalp-bergstation.js';
import { buildBuenda } from './buenda.js';
import { buildAlpengold } from './alpengold.js';
import { buildWaldhotel } from './waldhotel.js';
import { buildFlueela } from './flueela.js';
import { buildHerzJesu } from './herz-jesu.js';
import { buildRathaus } from './rathaus.js';
import { buildSlf } from './slf.js';
import { buildPmod } from './pmod.js';
import { buildConcordia } from './concordia.js';
import { buildMountainPlaza } from './mountain-plaza.js';
import { buildTobelmuehle } from './tobelmuehle.js';
import { buildNational } from './national.js';
import { buildFaerbi } from './faerbi.js';
import { buildSeebuel } from './seebuel.js';
import { buildEdelweiss } from './edelweiss.js';
import { buildJosephsHouse } from './josephs-house.js';
import { buildKulm } from './kulm.js';
import { buildBolgenPlaza } from './bolgen-plaza.js';
import { buildAoFoundation } from './ao-foundation.js';
import { buildYouthpalace } from './youthpalace.js';
import { buildFlueelaHospiz } from './flueela-hospiz.js';
import { buildRhbStations } from './rhb-stations.js';
import { buildStationCanopies } from './station-canopies.js';
import { buildHoehenweg } from './hoehenweg.js';
import { createNearParts } from './near-parts.js';
import { buildParsennRooms, openParsennWalls } from './parsenn-rooms.js';
import { buildJochTerrace } from './weissfluhjoch-terrace.js';
import { buildPischaDeck } from './pischa-deck.js';
import { buildSubways } from './subways.js';
import { levelAt, setLakeLevel } from './davos-lake.js';
import { buildLakeView } from './davos-lake-view.js';
import { buildLanglaufzentrum } from './langlaufzentrum.js';
import { buildBhfDorfUmgebung } from './bhf-dorf-umgebung.js';
import { buildFlueelastrasse } from './flueelastrasse.js';
import { buildHerti } from './herti.js';
import { buildBuendaWest } from './buenda-west.js';
import { buildBuendaOst } from './buenda-ost.js';
import { buildMuseumstrasse } from './museumstrasse.js';
import { buildZentrumRest } from './zentrum-rest.js';
import { buildDorfstrasse } from './dorfstrasse.js';
import { buildEinzelbauten6 } from './einzelbauten-6.js';
import { buildHohePromenade } from './hohe-promenade.js';
import { buildBoertjistrasse } from './boertjistrasse.js';
import { buildHofstrasse } from './hofstrasse.js';
import { buildHoehwaldstrasse } from './hoehwaldstrasse.js';
import { buildGruenistrasse } from './gruenistrasse.js';
import { buildSkistrasse } from './skistrasse.js';
import { buildWolfgang } from './wolfgang.js';
import { buildSeeufer } from './seeufer.js';
import { buildHochgebirgsklinik } from './hochgebirgsklinik.js';
import { buildDorfNord } from './dorf-nord.js';
import { buildDorfOst } from './dorf-ost.js';
import { buildDorfWest } from './dorf-west.js';
import { buildSchiaweg } from './schiaweg.js';
import { buildTurbanstrasse } from './turbanstrasse.js';
import { buildEdenstrasse } from './edenstrasse.js';
import { buildAlbertistrasse } from './albertistrasse.js';
import { buildTobelmuehlestrasse } from './tobelmuehlestrasse.js';
import { buildJenatschstrasse } from './jenatschstrasse.js';
import { buildRossweidstrasse } from './rossweidstrasse.js';
import { buildWildenerstrasse } from './wildenerstrasse.js';
import { buildBolgenstrasse } from './bolgenstrasse.js';
import { buildBrewery } from './craft-beer-brewery.js';
import { buildLandwasserstrasse } from './landwasserstrasse.js';
import { buildLaerchenring } from './laerchenring.js';
import { buildRiedstrasse } from './riedstrasse.js';
import { buildHertistrasse } from './hertistrasse.js';
import { buildAlteinring } from './alteinring.js';
import { buildSpinnelenweg } from './spinnelenweg.js';
import { buildPanoramaHotel } from './panorama-hotel.js';
import { buildSeewiesenstrasse } from './seewiesenstrasse.js';
import { buildUnold } from './unold.js';
import { createSpotMarkers, liftSpots } from './spot-markers.js';
import { buildNachzuegler } from './nachzuegler.js';
import { buildAnemonenweg } from './anemonenweg.js';
import { buildErbalpweg } from './erbalpweg.js';
import { buildBobbahnstrasse } from './bobbahnstrasse.js';
import { buildArbaweg } from './arbaweg.js';
import { buildCrestannes } from './crestannes.js';
import { buildEggastrasse } from './eggastrasse.js';
import { buildSpitalweg } from './spitalweg.js';
import { buildObereHofstrasse } from './obere-hofstrasse.js';
import { buildTalstrasse } from './talstrasse.js';
import { buildFoehrenweg } from './foehrenweg.js';
import { buildMattastrasse } from './mattastrasse.js';
import { buildSchwarzhornweg } from './schwarzhornweg.js';
import { buildBedraweg } from './bedraweg.js';
import { buildMattawaldstrasse } from './mattawaldstrasse.js';
import { buildDaehlenwaldstrasse } from './daehlenwaldstrasse.js';
import { buildStrelaalpstrasse } from './strelaalpstrasse.js';
import { buildOberhoefji } from './oberhoefji.js';
import { buildBueelweg } from './bueelweg.js';
import { buildClavadeleralp } from './clavadeleralp.js';
import { buildInDenBueelen } from './in-den-bueelen.js';
import { buildDischmaweg } from './dischmaweg.js';
import { buildStaflerstrasse } from './staflerstrasse.js';
import { buildLaerchenweg } from './laerchenweg.js';
import { buildLengmattastrasse } from './lengmattastrasse.js';
import { buildBordweg } from './bordweg.js';
import { buildGadenstattweg } from './gadenstattweg.js';
import { buildBruechweg } from './bruechweg.js';
import { buildEggaBodenstrasse } from './egga-bodenstrasse.js';
import { buildJunkerbodenstrasse } from './junkerbodenstrasse.js';
import { buildBaerentalerstrasse } from './baerentalerstrasse.js';
import { buildHitzenbodenstrasse } from './hitzenbodenstrasse.js';
import { buildChegelplatz } from './chegelplatz.js';
import { buildOrtolfistrasse } from './ortolfistrasse.js';
import { buildChummastrasse } from './chummastrasse.js';
import { buildRiedweg } from './riedweg.js';
import { buildSpinerstrasse } from './spinerstrasse.js';
import { buildLeidbachalpstrasse } from './leidbachalpstrasse.js';
import { buildAussergasse } from './aussergasse.js';
import { buildObergasse } from './obergasse.js';
import { buildFilisur } from './filisur.js';
import { buildSchmitten } from './schmitten.js';
import { buildLaret } from './laret.js';
import { buildWiesenHauptstrasse } from './wiesen-hauptstrasse.js';
import { buildChruezaweg } from './chruezaweg.js';
import { buildBodaweg } from './bodaweg.js';
import { buildJenisberg } from './jenisberg.js';
import { buildViaducts } from './viaduct.js';
import { buildStreetWalls } from './street-walls.js';
import { streamSurveyWalls } from './survey-walls.js';
import { buildObererSchluochtweg } from './oberer-schluochtweg.js';
import { buildTschuggen } from './tschuggen.js';
import { buildWiesnerAlpweg } from './wiesner-alpweg.js';
import { buildFlueelamederweg } from './flueelamederweg.js';
import { buildOberalpstrasse } from './oberalpstrasse.js';
import { buildGuferstrasse } from './guferstrasse.js';
import { buildKirchenstrasse } from './kirchenstrasse.js';
import { buildSchmelzboden } from './schmelzboden.js';
import { buildHautweg } from './hautweg.js';
import { buildInneralpstrasse } from './inneralpstrasse.js';
import { buildStafelalp } from './stafelalp.js';
import { buildSertigerstrasse } from './sertigerstrasse.js';
import { buildDischmaUnten } from './dischma-unten.js';
import { buildParsenn } from './parsenn.js';
import { buildDischmaOben } from './dischma-oben.js';
import { buildSertigDoerfli } from './sertig-doerfli.js';
import { buildChueealp } from './chueealp.js';
import { placeOnTerrain, liftColliders, streamTerrain, placeTerrainBlocks, groundHeight, surfaceHeight, deckWay, TERRAIN, refreshTerrainChunks, constrainToTunnel } from './terrain.js';
import { streamWinterSnow, WorldStreamer, groundBuilder, paintBuilder, trackBuilder, parkingBuilder, vectorGroundBuilder } from './world-stream.js';
import { createLandmarkStream, loadLandmarkData } from './landmark-stream.js';
import { createResidentialBuildings } from './residential-buildings.js';
import { buildVectorGround, groundCoverage, streamGroundMarkings } from './vector-ground.js';
import { FRAME } from './davos-frame.js';
import { buildStreetDetails } from './street-details.js';
import { createTrafficSystem, createHighwayTraffic } from './traffic.js';
import { buildRoadPaint } from './road-paint.js';
import { ThirdPersonControllerManager } from './controllers.js';
import { TouchControls } from './touch-controls.js';
import { GamepadControls } from './gamepad-controls.js';
import { actions, bindKeyboard } from './actions.js';
import { CameraSystem, CAMERA_PRESETS } from './cameras.js';
import { LightingSystem } from './lighting.js';
import { MapSystem } from './town-map.js';
import { setupSceneCulling, updateSceneCulling } from './scene-culling.js';
import { allowManyDraws, leanWalk, recordStaticDraws } from './static-draws.js';
import { createHorizon, hideBehindRelief } from './horizon.js';
import { CityAudioSystem } from './audio-system.js';
import { surfaceAt } from './ground-grip.js';
import { grazing } from './cow-pastures.js';
import { ChurchClocks, createSoundscape } from './soundscape.js';
import { bridgeLook } from './bridges.js';
import { CarRadio } from './car-radio.js';
import { createFrameGuard, createGpuFrameLoop, framesAllowed, createSceneryQueue, watchDeviceLost, deviceGone, showFault } from './frame-guard.js';
import { markWorldReady } from './world-ready.js';
import { createBuildTurns } from './build-turns.js';
import { createWorldDrawBudget, lateShaders, precompileShaders, renderEmptyFrame } from './shader-warmup.js';
import { bindHudSize } from './hud-size.js';
import { life } from './character/life.js';
import { climateOf } from './character/climate.js';
import { setupCompactMenu, setupPopovers, setupFigureMenu, setupCredits, blurClickedButtons } from './hud-dialogs.js';
import { createLoadingScreen } from './loading-screen.js';
import { createLocationSign } from './hud-location.js';
import { bindRadioBadge } from './hud-radio.js';
import { bindKeyBar } from './hud-keybar.js';
import { dressTexts, movementActions, vehicleActions } from './game-actions.js';
import { BUILT_ULTRA, GRAPHICS, LIVE, pixelRatioNow, QUALITY, likelyLevel, setBackend, setLevel, skipped, skipLabel, setWorldCenter, inWorld, WORLD } from './quality.js';
import { FIXED, MODES, createGovernor, readSaved, save as saveGraphics } from './quality-governor.js';
import { releaseMapLayers } from './map-layer-cache.js';
import { releaseUploadedGeometry, releasedGeometryStats, compactStaticGeometry, keepPipelinesOfReleasedObjects, flattenDraws, flatDrawStats, dropShaderModules, shaderModuleStats, dropFarGeometry, farGeometryStats } from './gpu-memory.js';
import { releaseCutBuffers } from './terrain-grid.js';
import { isWinter, setSeason, setWinterBlend, winter } from './season.js';
import { gameClock } from './game-clock.js';
import { dayLine, eventAt, eventName } from './calendar.js';
import { createEventWorld, eventOverlay } from './event-world.js';
import { buildLakeSport } from './lake-sport.js';
import { buildWakeWorld } from './wake-world.js';
import { buildWefAirspace } from './wef-airspace-world.js';
import { buildWefPursuit } from './wef-pursuit-world.js';
import { EVENT_SETS } from './event-sets.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { missionClockTime } from './mission-windows.js';
import { stepFlags } from './flag-wave.js';
import { buildGrass } from './grass.js';
import { buildFastForward } from './fast-forward.js';
import { presetMinute, createSample, sampleDay, skiersOut, wearHoursAt } from './day-cycle.js';
import { groomMap } from './groom-map.js';
import { buildMissions } from './missions.js';
import { buildGta, hasGtaState } from './gta.js';
import { createCockpits } from './cockpit.js';
import { createDrivers } from './drivers.js';
import { bindCockpitTaps, createCockpitScreens } from './cockpit-screens.js';
import { buildSideIncome } from './side-income-world.js';
import { buildHomebase } from './homebase-world.js';
import { BASES } from './homebase.js';
import { buildCamperSleep } from './camper-sleep-world.js';
import { buildNightlife } from './nightlife-world.js';
import { buildCasino } from './casino-world.js';
import { buildStory } from './story-world.js';
import { createPlayStats, setOnTally, travelKind } from './play-stats.js';
import { createHeatTrail } from './heat-trail.js';
import { createLiveBeacon, liveEnabled, setLiveEnabled } from './live-beacon.js';
import { buildFreeFlight } from './paraglide-free.js';
import { buildSkyGliders } from './sky-gliders.js';
import { GTA_START } from './vehicle-depots.js';
import { VEHICLE_SPECS, playerContact } from './vehicle-specs.js';
import { DirectLighting, watchShaderModules, previousGpuLog } from './gpu-diagnostics.js';
import { KEYS, readJson, writeJson } from './storage-keys.js';

// Saved player state (localStorage KEYS.playerState); older versions are ignored
const SAVE_VERSION = 7; // 7: new starts for every player (controllers.js PLAYER_STARTS: the cyclist by the Seehof Seeli, the pedestrian at the Eisstadion, the Rega over the Jakobshornbahn, the groomer on the Bündawiese); 6: the VW T3 on the Dischmastrasse; 4: Davos (saves from before the buildings stood on the terrain could start inside one)

// The game (js/gta.js): on foot, into the vehicles that stand about. A first visit starts on foot by the Bahnhof
// Davos Platz, and ignores a save from before the game played this way (it starts afresh, see js/gta.js)
const FIRST_START = GTA_START;
// A page leaving for good (leavePage: a teleport's reload, the login) leaves this mark for the page it loads: it waits
// MOVE_BREATH ms before building
const MOVING_KEY = KEYS.moving, MOVE_BREATH = 2500, GONE_BREATH = 6000;
/** The breath (ms) the page that left asked for, 0 when none did */
const movedHere = () => { try { const m = sessionStorage.getItem(MOVING_KEY); if (m) sessionStorage.removeItem(MOVING_KEY); return Number(m) || 0; } catch { return 0; } };
const FRESH_GTA = !hasGtaState();
// The player's save, read once as the page starts (a signed-in player's cloud save is in storage by then, js/start.js):
// the world's centre, the buildings' and orthophotos' start and the restore below all go by it. null: none, or an older one
const SAVED_PLAYER = (() => { const s = readJson(KEYS.playerState); return s?.version === SAVE_VERSION ? s : null; })();

// js/main.js
// Main entry point for Davos in Three.js WebGPURenderer & TSL (three.js dev, see index.html)

// Keep the phone's breadcrumbs through the first streamed scenery as well.
// A phone that kills the tab mid-start (iOS does, without a message) shows on its next start where the last one ended.
const BOOT_KEY = KEYS.boot;
// (the stage carries the ?qset=skip:... setting along: "compile 3/40 terrain [skip: landmarks+lights]")
const SKIP_TAG = skipLabel() ? ` [skip: ${skipLabel()}]` : '';
const boot = {
  previous: readJson(BOOT_KEY),
  state: { stage: 'start' + SKIP_TAG, skip: skipLabel(), at: new Date().toISOString(), ua: navigator.userAgent, errors: [] },
  save() { writeJson(BOOT_KEY, this.state); }, // (storage may be off)
  finished: false,
  stage(label) { if (this.finished) return; this.state.stage = label + SKIP_TAG; this.save(); },
  error(message) { if (this.finished && !this.tracking) return; if (this.state.errors.length < 5) this.state.errors.push(String(message).slice(0, 600)); this.save(); },
  clear() {
    this.tracking = false;
    try { localStorage.removeItem(BOOT_KEY); } catch { /* storage may be off */ }
  },
  done(track) {
    this.finished = true;
    if (!track) return this.clear();
    this.tracking = true;
    this.started = performance.now();
    this.checkpoint('first frame');
    addEventListener('pagehide', () => this.clear(), { once: true });
  },
  checkpoint(label) {
    if (!this.tracking) return;
    const seconds = Math.floor((performance.now() - this.started) / 1000);
    if (seconds >= 30) return this.clear();
    this.state.stage = `+${seconds}s ${label}` + SKIP_TAG;
    this.save();
  }
};
boot.save();
// (where it happened too: file, line and the first frames of the stack; "Script error." alone says nothing)
const errorText = (err, message, file, line, col) => [message || err?.message || String(err),
  file ? `@ ${String(file).split('/').pop()}:${line}:${col}` : '', err?.stack ? err.stack.split('\n').slice(0, 3).join(' < ') : ''].filter(Boolean).join(' ');
addEventListener('error', (e) => boot.error(errorText(e.error, e.message, e.filename, e.lineno, e.colno)), true);
addEventListener('unhandledrejection', (e) => boot.error('unhandled: ' + errorText(e.reason)));

async function initApp() {
  // (on a phone with Safari's engine: JavaScript's memory cleared up in good time, while loading too, js/tidy-memory.js)
  const tidying = QUALITY.tidyEvery > 0 && tidies();
  let calmAt = Infinity; // (a while after the start most of what is built later stands)
  // (all the time while loading, in moderation while one plays)
  const tidyUp = () => (calmAt === Infinity ? tidyMemory() : tidyIfDue(QUALITY.tidyEvery));
  let tidier = tidying ? keepTidy(QUALITY.tidyLoading) : 0;
  const between = tidying ? tidyBetween(THREE.BufferGeometry.prototype, 'setAttribute') : null; // (inside the long steps too)
  const container = document.getElementById('canvas-container');
  // The loading screen (js/loading-screen.js): its line, its bar, the notes on a last start that went wrong
  const loading = createLoadingScreen({ previous: boot.previous, gpuLog: previousGpuLog(), skip: skipLabel() });

  // (?memhud=1: the read-out for a real phone, js/mem-hud.js; loaded and hooked in only with the switch)
  const memHud = /[?&]memhud=(1|true)\b/.test(location.search) ? await import('./mem-hud.js') : null;
  memHud?.countGpuAllocations();

  // 1. Initialize Three.js WebGPURenderer with 32-bit float reversedDepthBuffer
  // (the device profile, js/quality.js: no MSAA on the mobile one, whose four samples of each render target cost more
  // than its screen gains from them)
  const renderer = new THREE.WebGPURenderer({
    antialias: QUALITY.antialias,
    powerPreference: 'high-performance',
    reversedDepthBuffer: true,
    forceWebGL: QUALITY.forceWebGL,
    multiview: QUALITY.xr && QUALITY.xrMultiview // (a VR headset: both eyes in one pass where the browser can, js/xr.js)
  });
  renderer.setPixelRatio(pixelRatioNow());
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  // (the mobile profile, js/quality.js: no point and spot lights in the shaders at all, js/gpu-diagnostics.js; the
  // lamps and windows glow by their emissive materials)
  renderer.lighting = QUALITY.clusteredLighting ? new ClusteredLighting(...QUALITY.clusterLights) : new DirectLighting();
  container.appendChild(renderer.domElement);

  // Start-up phase timings (logged once as "[init] ...") to keep load-time regressions traceable
  let initTimings = [];
  let initMark = performance.now();
  const markInit = (label) => {
    const now = performance.now();
    initTimings.push(`${label} ${Math.round(now - initMark)}ms`);
    initMark = now;
    boot.stage(label);
  };

  loading.say(msg('Starting the renderer…', 'Die Grafik wird gestartet …'));
  await Promise.all([renderer.init(), loadSurfaces()]);
  if (!QUALITY.mobile) allowManyDraws(renderer); // (before anybody is made: js/character/crowd.js)
  keepPipelinesOfReleasedObjects(renderer);
  // (the mobile profile, js/quality.js flatDraws: nothing drawn with an index buffer, js/gpu-memory.js)
  if (QUALITY.flatDraws) flattenDraws(renderer);
  // (not with recorded draws, js/static-draws.js: what is replayed never passes renderObject and would count as unseen)
  const sweepFar = QUALITY.dropFar && !QUALITY.staticDraws && renderer.backend.isWebGPUBackend ? dropFarGeometry(renderer, QUALITY.dropFar) : null;
  if (QUALITY.dropShaderModules) dropShaderModules(renderer);
  markInit('renderer');
  // (the mobile profile: every shader module numbered in the breadcrumbs, with its object, length and hash, and the
  // compiler's complaints; ?qset=shaderLog:true elsewhere)
  const shaderLog = renderer.backend.isWebGPUBackend && (QUALITY.mobile || QUALITY.shaderLog)
    ? watchShaderModules(renderer, { stage: (label) => boot.stage(label), error: (message) => boot.error(message), keepWGSL: true })
    : null;
  if (!shaderLog) {
    renderer.backend.device?.lost?.then((info) => boot.error(`GPU device lost: ${info.reason || ''} ${info.message || ''}`));
  }
  // The game is over on this page (a teleport's reload, the login's redirect, a reload after the GPU is gone): its GPU
  // memory goes back now, and the page loading next takes a breath before it builds (MOVE_BREATH; GONE_BREATH after a
  // GPU process died, Safari gives a dead page's GPU memory back late). The next page is built while this one is still
  // in memory otherwise: on an iPhone the two together were more than the GPU process is allowed
  const leavePage = (breath = MOVE_BREATH) => {
    renderer.setAnimationLoop(null);
    try { renderer.backend.device?.destroy?.(); } catch { /* the navigation frees it anyway */ }
    try { sessionStorage.setItem(MOVING_KEY, String(breath)); } catch { /* (storage may be off: the new page just builds at once) */ }
  };
  // The game's page loads again: on a phone by way of moving.html (js/moving.js), which waits until this page has left the
  // memory. Straight away when that page can't be had (offline and never kept)
  const loadAgain = async () => {
    let way = false;
    if (QUALITY.mobile) {
      try { way = (await fetch('./moving.html', { signal: AbortSignal.timeout(3000) })).ok; } catch { /* (then without) */ }
    }
    if (way) window.location.replace(`./moving.html${window.location.search}${window.location.hash}`);
    else window.location.reload();
  };
  const reloadAfterGone = () => { leavePage(GONE_BREATH); setTimeout(loadAgain, 50); };
  // What a lost or silent GPU does (js/frame-guard.js deviceGone): the player is saved and the page reloads, or, when it
  // just did, a message with a reload button
  const whenGone = {
    storage: localStorage,
    save: () => {
      // (a GPU that gave up under this much of the town gets less of it next time)
      const was = readSaved(localStorage, KEYS.quality, QUALITY.name);
      if (was.mode === 'auto' && LIVE.level > 0) saveGraphics(localStorage, KEYS.quality, { profile: QUALITY.name, mode: 'auto', level: LIVE.level - 1, ceiling: LIVE.level - 1 });
      try { savePlayerState(); gameClock.save(); } catch { /* (lost during the start: nothing to save yet) */ }
    },
    reload: reloadAfterGone,
    notify: (text) => showFault(`Grafikfehler: ${text}`, reloadAfterGone)
  };
  watchDeviceLost(renderer.backend.device, whenGone);
  console.info(`[renderer] Three.js r${THREE.REVISION}; ${renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL fallback'}`);
  container.dataset.renderer = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL fallback';
  // The profile tightens on the WebGL 2 fallback; the HUD names the backend actually drawing
  setBackend(renderer.backend.isWebGPUBackend);
  const backendLabel = document.getElementById('hud-backend');
  if (backendLabel) backendLabel.textContent = QUALITY.backend;
  console.info(`[quality] ${QUALITY.name} profile (${QUALITY.reason}), ${QUALITY.backend}`);
  container.dataset.threeRevision = THREE.REVISION;

  // 2. Build Scene & Physical Atmospheric Sky / PMREM IBL / 4096x4096 Shadow Lighting
  const scene = new THREE.Scene();
  const drawBudget = QUALITY.stagedDraws && shaderLog ? createWorldDrawBudget(renderer, scene, () => shaderLog.modules) : null;
  globalThis.__slopdavosBuild = { scene, renderer }; // (for the memory probes: the scene while it is still being built)
  const lightingSystem = new LightingSystem(scene, renderer);
  const surround = createSurround({ renderer, lighting: lightingSystem }); // (before any vehicle's material is made: what they mirror)
  // (?qset=skip:a+b, js/quality.js: whole systems left out, to find what a device can't take; NOOP stands in for
  // their per-frame hooks)
  const NOOP = () => {};
  // What falls from the sky (js/weather.js says how hard): in one group, which the missions indoors hide ('precipitation')
  const precipitation = new THREE.Group();
  precipitation.name = 'precipitation';
  scene.add(precipitation);
  let grassHouses = null; // (which houses there are: the controllers know, built later)
  const grass = skipped('grass') ? { update: NOOP } : buildGrass(scene, { inHouse: (x, z) => !!grassHouses?.insideBuilding(x, z) }); // the blades round the camera in summer
  const snowfall = skipped('snowfall') ? { update: NOOP } : buildSnowfall(precipitation, { night: lightingSystem.uNightFactor }); // falling snow in winter
  const rainfall = skipped('rainfall') ? { update: NOOP } : buildRainfall(precipitation, { night: lightingSystem.uNightFactor }); // rain in summer
  // A thunderstorm's lightning; its thunder is the audio's (built later: looked up when it strikes)
  let thunder = null;
  const lightning = buildLightning(scene, { lighting: lightingSystem, onStrike: (strike) => thunder?.(strike) });
  // The weather: the clock's course, or held (?weather=<id>, __slopdavos.weather(id); a mission holds its own)
  const weather = createWeather();
  const debugWeather = weatherSwitch(location.search);
  weather.hold(debugWeather);
  let weatherNow = weather.at(gameClock.total);
  markInit('lighting');

  await loading.built('ground', msg('Laying out the valley…', 'Das Tal wird angelegt …'));
  const landmarkData = QUALITY.name === 'mobile' ? loadLandmarkData().catch((error) => {
    console.warn('[landmarks] using original models', error);
    return null;
  }) : null;

  // 3. Build Davos' ground, landmarks, blocks, street details & traffic. The engine builds them for a flat world: the
  // static scenery is laid onto the terrain once built (terrain.js); swissBUILDINGS3D and the ground are already in place.
  const flatWorld = new Set(scene.children);
  // (the mobile profile: a breath between the heavy builders, in which the browser's idle-time garbage collection can
  // free the hundreds of MB of temporary arrays each leaves behind before the next piles more on top)
  const breathe = () => (tidying ? tidyMemory() : QUALITY.mobile ? new Promise((resolve) => setTimeout(resolve, 60)) : null);
  // The part of the valley built in detail (the mobile profile: QUALITY.worldRadius around where the player starts)
  {
    let start = FIRST_START; // (a first visit starts on foot or by bike, see below)
    const p = FRESH_GTA ? null : SAVED_PLAYER?.entities?.[SAVED_PLAYER.activeMode];
    if (Number.isFinite(p?.x) && Number.isFinite(p?.z)) start = p;
    setWorldCenter(start.x, start.z);
    if (WORLD.radius !== Infinity) console.info(`[world] detail within ${WORLD.radius} m of ${Math.round(start.x)}, ${Math.round(start.z)}`);
  }
  // A teleport beyond the town reloads the page (userTeleport below): on a phone the old town is still being let go
  // of while the new one is built, and the two together were more than the web process was allowed (1.75 GB when
  // iOS killed it); a breath first lets Safari give the old one back before the heavy builders start
  const breath = QUALITY.mobile ? movedHere() : 0;
  if (breath) {
    loading.say('Moving the town…');
    await new Promise((resolve) => setTimeout(resolve, breath));
  }
  await loading.built('streets', 'Opening the streets…');
  const cityGrid = await buildCityGrid(scene); // (async: the mobile profile pauses within, js/city-grid.js)
  const lakeView = skipped('lake') ? null : buildLakeView(scene, scene.getObjectByName('Davosersee')); // (its level through the year: js/davos-lake.js)
  // (the mobile profile: the ground layers' vertices shared and their normals in bytes at once, js/gpu-memory.js:
  // ~85 MB of draped corners down to ~25 MB before the rest is built. On the flat-draws profile the index buffers stay
  // until the first draw writes them out (flattenDraws): the terrain, relief and pistes the camera never reaches had
  // held ~130 MB written out flat in Safari's web process, a third of that indexed)
  const compacted = { geometries: 0, before: 0, after: 0 };
  const compact = (roots) => {
    if (!QUALITY.compactGeometry) return;
    const st = compactStaticGeometry(roots, { index: !QUALITY.flatDraws });
    for (const k of Object.keys(compacted)) compacted[k] += st[k];
  };
  compact([cityGrid.group]);
  // The mobile profile (js/quality.js worldRadius): the streets, markings, track bed and car parks come in 500 m cells
  // round the player and go again behind (js/world-stream.js); the cells of the start are built now, the rest while
  // playing. Each part built gets what the start-up build gives the static scenery below: compacted, its instances in
  // storage buffers, its matrices set (the scene's are frozen), its colliders with the controllers
  const worldHooks = { controllers: null };
  // Limit the phone's rolling street cells independently of the snow of the ski runs and trails (streamWinterSnow).
  const townHooks = {
    onAdded: (objects, colliders) => {
      compact(objects);
      for (const root of objects) {
        if (renderer.backend.isWebGPUBackend) root.traverse((o) => { if (o.isInstancedMesh && !o.instanceMatrix.isStorageInstancedBufferAttribute) o.instanceMatrix = new THREE.StorageInstancedBufferAttribute(o.instanceMatrix.array, 16); });
        root.updateMatrixWorld(true);
      }
      if (colliders.length) worldHooks.controllers?.addColliders(colliders);
    },
    onRemoved: (objects, colliders) => { if (colliders.length) worldHooks.controllers?.removeColliders(colliders); }
  };
  const world = QUALITY.worldRadius > 0 ? new WorldStreamer({ scene, radius: Math.max(500, QUALITY.worldRadius - (QUALITY.name === 'mobile' ? 700 : 300)), hysteresis: 300, ...townHooks }) : null;
  if (world) {
    world.addBuilder(groundBuilder());
    await world.prime(WORLD.x, WORLD.z);
    refreshTerrainChunks({ all: true }); // (the terrain sinks a little under the streets just built)
    console.info('[world] cells of the start:', JSON.stringify(world.info()));
  }
  // What is built once the town stands gets what the start-up build gives the static scenery: compacted, on WebGPU its
  // instances in storage buffers, its matrices set (the scene's are frozen)
  let watchRelief = NOOP; // (what the relief may hide, once the start's scene stands: see `relief` below)
  const finishLateScenery = (roots) => {
    compact(roots);
    for (const root of roots) {
      if (renderer.backend.isWebGPUBackend) root.traverse((o) => { if (o.isInstancedMesh) o.instanceMatrix = new THREE.StorageInstancedBufferAttribute(o.instanceMatrix.array, 16); });
      root.updateMatrixWorld(true);
      watchRelief(root);
    }
  };
  // The winter-only scenery: on the mobile profile (js/quality.js) only built once winter comes (trails and runs a
  // summer visit never shows; they lie on the terrain already, 'absolute'). It stays built through the summers: compacted
  // it is ~4 MB of vertex data, and building it again would allocate ~50 MB of arrays and about as much again of objects
  // each time, on a phone whose trouble is such peaks
  // On the desktop a start in summer builds it once the town is on screen (js/winter-scenery.js)
  let winterHikePosts = [], winterSnow = null;
  const winterScenery = skipped('winter') ? null : createWinterScenery(scene, {
    streamed: !!world, lazy: QUALITY.lazyWinter, snowing: gameClock.winterBlend > 0, frame: () => renderer.info.frame,
    begin() { if (world) winterSnow = streamWinterSnow(scene, townHooks.onAdded); }, // (their snow, on the phone: round the player)
    built(group, posts, late) {
      if (posts) { if (worldHooks.controllers) worldHooks.controllers.addKnockablePosts(posts); else winterHikePosts = posts; } // (the trails' signposts are solid)
      if (late) finishLateScenery([group]);
    }
  });
  const winterSceneryPending = () => !!winterScenery?.pending();
  if (winterScenery && !winterSceneryPending()) { await winterSnow?.prime(WORLD.x, WORLD.z); await breathe(); }
  const crossCountry = skipped('winter') ? { update: NOOP } : buildCrossCountry(scene); // cross-country skiers on them (js/cross-country.js)
  const winterHikers = skipped('winter') ? { update: NOOP } : buildWinterHikers(scene); // winter hikers (and dogs) on them near the camera (js/winter-hikers.js)
  // (the mobile profile, js/quality.js: the golf course and the streams are built a few seconds after the first frame,
  // one at a time: their build allocates ~1.5 GB of short-lived arrays, which then never adds to the start's peak)
  let golfCourse = null; // (js/golf.js, for its reach on the phone)
  const scenery = QUALITY.name === 'mobile' ? createSceneryQueue({ tidy: tidying ? () => { releaseStatic(); return tidyUp(); } : null, every: () => (performance.now() < calmAt ? 4 : 40) }) : null;
  const deferred = [];
  const buildLater = (name, build, wanted = null) => (QUALITY.deferScenery ? deferred.push({ name, build, wanted }) : build()); // (`wanted()`: not before it holds)
  // (not under the snow, nor from afar: that build was the phone's peak of memory after every start)
  const nearParts = QUALITY.nearScenery ? createNearParts(townHooks) : null; // (the phone: js/near-parts.js)
  const golfNear = QUALITY.golfReach > 0 ? golfReach() : null;
  if (!skipped('golf')) buildLater('golf', () => buildGolf(scene, scenery?.wait), golfNear && (() => winter.value < 1 && golfNear(cameraSystem.camera.position)));
  // the vector ground: the sports grounds' tartan, turf and clay and their lines, traced from the full-resolution aerial
  // photo (js/vector-ground.js), sharp where the orthophoto is not; cell by cell round the player on the phone
  if (!skipped('ground') && !world) buildLater('ground', () => buildVectorGround(scene).group);
  if (world && !skipped('ground')) world.addBuilder(vectorGroundBuilder());
  if (!skipped('ground')) setGroundCoverage(groundCoverage()); // (measured per chunk; QUALITY.orthoSkipCoverage decides)
  // the road paint and the yards traced from the aerial photo, cell by cell near the camera (js/vector-ground.js)
  const groundMarkings = skipped('ground') ? { update: NOOP } : streamGroundMarkings(scene);
  const winterSports = skipped('winter') ? { update: NOOP } : buildWinterSports(scene); // skiers and snowboarders on the runs near the camera, in winter
  let creekTurns = 0; // (their build leaves ~2 GB behind in all, some 10 MB a turn: with the clearing up left to tidyIfDue the page once stood at 1470 MB)
  if (!skipped('streams')) buildLater('streams', () => (scenery ? buildStreamsCalmly(scene, async () => { await scenery.wait(); if (tidying && ++creekTurns % 10 === 0) await tidyMemory({ each: 1 }); }) : buildStreams(scene))); // the Landwasser's open stretches, the Dischmabach and the side creeks
  const shops = skipped('shops') ? { refine: NOOP } : buildShops(scene); // the businesses' signs (js/shops-data.js)
  const parking = skipped('parking') || world ? { colliders: [], update: NOOP } : buildParking(scene); // the car parks' bays and parked cars (js/parking-data.js)
  if (world && !skipped('parking')) world.addBuilder(parkingBuilder()); // (cell by cell round the player instead)
  // (the house groups in detail round the camera, shells farther out: QUALITY.residentialDetailRadius, js/residential-buildings.js)
  const residential = QUALITY.residentialDetailRadius > 0
    ? createResidentialBuildings(scene, compact, { radius: QUALITY.residentialDetailRadius, windows: !QUALITY.mobile }) : null;
  const residentialOptions = residential ? { streamer: residential } : undefined;
  const baked = await landmarkData;
  const landmarks = baked ? createLandmarkStream(scene, baked, compact) : null;
  const model = (key, build) => skipped(key) ? { colliders: [] } : landmarks ? landmarks.add(key, build) : build(scene);
  await loading.built('houses', msg('Building the houses…', 'Die Häuser werden gebaut …'));
  const firstBuilding = scene.children.length;
  const detailHouses = skipped('detailhouses') ? { colliders: [] } : buildDetailHouses(scene); // houses rebuilt from photographs (js/detail-houses.js)
  const landmarkBuildings = skipped('landmarks') ? { colliders: [] } : buildLandmarkBuildings(scene); // Eisstadion, Kongresszentrum, eau-là-là, Natureisbahn (js/landmark-buildings.js)
  const pfadiheim = skipped('pfadiheim') ? { colliders: [] } : buildPfadiheim(scene); // the Pfadiheim Davos, after its photographs (js/pfadiheim.js)
  const spital = model('spital', buildSpital); // the Spital Davos: concrete, reliefs, the entrance hall (js/spital.js)
  const samd = model('samd', buildSamd); // the SAMD's main building: white plaster, the stair tower with the name, the porch (js/samd.js)
  model('berufsfachschule', buildBerufsfachschule); // the vocational school by the Hotel Grischa: concrete, green glass, the folded tower (js/berufsfachschule.js)
  const kongressHotel = model('kongressHotel', buildKongressHotel); // the Kongress Hotel: loggias, the timber roof edge, the stair tower, the name (js/kongress-hotel.js)
  const unold = model('unold', buildUnold); // the Nino Unold garage: two blocks of flats with red glazed bays over the showroom and its canopy (js/unold.js)
  const kirchnerMuseum = model('kirchnerMuseum', buildKirchnerMuseum); // the Kirchner Museum: four cubes in frosted glass round the low hall (js/kirchner-museum.js)
  const centralSporthotel = model('centralSporthotel', buildCentralSporthotel); // the Central Sporthotel: the arched podium, the tower with its balconies (js/central-sporthotel.js)
  const seehof = model('seehof', buildSeehof); // the Hotel Seehof: the old hotel with its mansard and tower, the new wing over the glazed hall (js/seehof.js)
  const ameron = model('ameron', buildAmeron); // the AMERON Mountain Hotel: plaster and larch over the shops' glazed ground floor (js/ameron.js)
  const schweizerhof = model('schweizerhof', buildSchweizerhof); // the Hotel Schweizerhof Morosani: white plaster and timber windows over the Promenade's arcade, the house south of it (js/schweizerhof.js)
  const hiltonGardenInn = model('hiltonGardenInn', buildHiltonGardenInn); // the Hilton Garden Inn: larch battens and stepping loggias on the street, the low building west of it (js/hilton-garden-inn.js)
  const meierhof = model('meierhof', buildMeierhof); // the Hotel Meierhof: the old house on the Promenade with its oriel and gable, the name down its front (js/meierhof.js)
  const montana = model('montana', buildMontana); // the Hotel Montana: the gables and jerkinheads, the arched row, the bar and the Stube on the street (js/montana.js)
  const sportHotelParsenn = model('sportHotelParsenn', buildSportHotelParsenn); // the Sport Hotel Parsenn: white plaster under the saddle roofs, the name in script on the Promenade gable, the restaurant (js/sport-hotel-parsenn.js)
  const symondpark = model('symondpark', buildSymondPark); // SymondPark: the screen of bars round the Migros and its restaurant (js/symondpark.js)
  const buendnerhof = model('buendnerhof', buildBuendnerhof); // the Hotel Bündnerhof: pink plaster, the name over the entrance, the balconies and the glazed hall on the west (js/buendnerhof.js)
  const hotelPostMorosani = model('hotelPostMorosani', buildHotelPostMorosani); // the Hotel Post Morosani: the cream old block with its friezes, the gilt POSTHOTEL on the roof, the restaurant on the north (js/hotel-post-morosani.js)
  const grischa = model('grischa', buildGrischa); // the Hotel Grischa: red plaster, the name on the car park front, the canopy on the Talstrasse (js/grischa.js)
  const casaBellina = model('casaBellina', buildCasaBellina); // the Casa Bellina: glazed balconies with their sun blinds stepping along the street (js/casa-bellina.js)
  const stTheodul = model('stTheodul', buildStTheodul); // St. Theodul: the white church with its porch of three arches, the tower with its dials and onion (js/st-theodul.js)
  const turmhotelVictoria = model('turmhotelVictoria', buildTurmhotelVictoria); // the Turmhotel Victoria: the round tower with its striped shutters and helm, the balconies on the south front, the staff door (js/turmhotel-victoria.js)
  const gredighaus = model('gredighaus', buildGredighaus); // the Gredighaus: cream plaster with terracotta strips, the name over the canopy, the shops on the Promenade (js/gredighaus.js)
  const villaVecchia = model('villaVecchia', buildVillaVecchia); // the Villa Vecchia, the Gemeindehaus: striped shutters, the painted arms and the name on the east front (js/villa-vecchia.js)
  const schneiders = model('schneiders', buildSchneiders); // Schneider's: cream plaster, red shutters, the timber balconies and the shop front on the Promenade (js/schneiders.js)
  const hotelAltePost = model('hotelAltePost', buildHotelAltePost); // the Hotel Alte Post: the pink house and the timber wing, the gilt ALTE POST on its roof (js/hotel-alte-post.js)
  const hausFrohsinn = model('hausFrohsinn', buildHausFrohsinn); // Haus Frohsinn: the balcony front, the name on its west end (js/haus-frohsinn.js)
  const schneidersChalet = model('schneidersChalet', buildSchneidersChalet); // the tea-room before Schneider's: the winter garden on its terrace, the verandas and the oriel against Schneider's wall (js/schneiders-chalet.js)
  const pischa = model('pischa', buildPischa); // the Pischa bus kiosk by the Parsennbahn: dark boards, the posters, the flag (js/pischa.js)
  const weber = model('weber', buildWeber); // the house of the Bäckerei-Konditorei Weber: pink plaster, the painted moon and baker, the bakery and the café on the Promenade (js/weber.js)
  const migrosDorf = model('migrosDorf', buildMigrosDorf); // the Migros Davos Dorf: the shop front on the Promenade, the orange M (guessed: no photo shows its walls) (js/migros-dorf.js)
  const sparDorf = model('sparDorf', buildSparDorf); // the Spar Davos Dorf: the red block on the Bahnhofstrasse, the corner house with SPAR over its porch, its glass bands and canopy, the houses behind (js/spar-dorf.js)
  const bubenbrunnen = model('bubenbrunnen', buildBubenbrunnen); // the Bubenbrunnen before St. Theodul: the sandstone basin, the carved block with the boys under its cap (js/bubenbrunnen.js)
  const parsennbahnTal = model('parsennbahnTal', buildParsennbahnTal); // the Parsennbahn's valley station by hand (js/parsennbahn-tal.js)
  const feuerwehrDorf = model('feuerwehrDorf', buildFeuerwehrDorf); // the Feuerwehrdepot Dorf by hand (js/feuerwehr-dorf.js)
  const parsennGada = model('parsennGada', buildParsennGada); // the Parsenn Gada's house by hand (js/parsenn-gada.js)
  const talstrasseBlock = model('talstrasseBlock', buildTalstrasseBlock); // the block on the Talstrasse by hand (js/talstrasse-block.js)
  const talstrasseChalet = model('talstrasseChalet', buildTalstrasseChalet); // the chalet on the Talstrasse by hand (js/talstrasse-chalet.js)
  const felina = model('felina', buildFelina); // the house Felina at Dischmastrasse 26, new in 2026: larch boards over grey render, the broad gable on the street, the shield (js/felina.js)
  const kuenzli = model('kuenzli', buildKuenzli); // the timber works of Künzli Davos at Dischmastrasse 63–65: the open store, the slatted office and hall, the white works, the tower with the name, the silo (js/kuenzli.js)
  const sunnabelle = model('sunnabelle', buildSunnabelle); // the house of flats Sunnabelle at Gadaweg 8, new in 2026 (js/sunnabelle.js)
  const duchliStall = model('duchliStall', buildDuchliStall); // the big stable at the Duchliweg's end (js/duchli-stall.js)
  const davosBiogas = model('davosBiogas', buildDavosBiogas); // the biogas plant beside it: the digester under its black dome, the tank, the hall (js/davos-biogas.js)
  const solariapark = model('solariapark', buildSolariapark); // the houses of the Solariapark, new in 2025 (js/solariapark.js)
  const ettingerSport = model('ettingerSport', buildEttingerSport); // the house of Ettinger Sport by hand (js/ettinger-sport.js)
  const seeliPark = skipped('seeliPark') ? { colliders: [] } : buildSeeliPark(scene); // the Seehof Seeli's park (js/seeli-park.js)
  const hardRockHotel = model('hardRockHotel', buildHardRockHotel); // the Hard Rock Hotel complex by hand (js/hard-rock-hotel.js)
  const tinzenblick = model('tinzenblick', buildTinzenblick); // the Tinzenblick by hand (js/tinzenblick.js)
  const pauluskirche = model('pauluskirche', buildPauluskirche); // the Pauluskirche by hand (js/pauluskirche.js)
  const schweizerhaus = model('schweizerhaus', buildSchweizerhaus); // the Schweizerhaus by hand (js/schweizerhaus.js)
  const fegDavos = model('fegDavos', buildFegDavos); // the Freie Evangelische Gemeinde's church by hand (js/feg-davos.js)
  const pischaTerminal = model('pischaTerminal', buildPischaTerminal); // the Pischa terminal by hand (js/pischa-terminal.js)
  const clubHotel = model('clubHotel', buildClubHotel); // the Club Hotel by hand (js/club-hotel.js)
  const bristol = model('bristol', buildBristol); // the Bristol by hand (js/bristol.js)
  const hofmaenner = model('hofmaenner', buildHofmaenner); // the house of Sport Hofmänner by hand (js/hofmaenner.js)
  const europeBlock = model('europeBlock', buildEuropeBlock); // the Hotel Europe's block by hand (js/europe-block.js)
  const promenadeMansard = model('promenadeMansard', buildPromenadeMansard); // the house with the mansard on the Promenade by hand (js/promenade-mansard.js)
  const clubHotelTower = model('clubHotelTower', buildClubHotelTower); // the Club Hotel's tower by hand (js/club-hotel-tower.js)
  // the large flat-roofed houses after photographs: the sanatoria Grüeni and Valbella, the cantonal bank's seat, the Hotel
  // Davoserhof, Casa Alberti and the blocks built since 2021 (js/photo-blocks.js; the walls are js/landmarks.js')
  for (const [key, build] of [['klinikTsh', buildKlinikTsh], ['valbella', buildValbella], ['gkb', buildGkb], ['davoserhof', buildDavoserhof], ['casaAlberti', buildCasaAlberti],
    ['neubautenPlatz', buildNeubautenPlatz], ['neubautenDorf', buildNeubautenDorf], ['neubautenOst', buildNeubautenOst], ['werkhoefe', buildWerkhoefe]]) model(key, build);
  if (QUALITY.extras) model('solarRoof', buildSolarRoof); // the folding solar roof over the sewage works' basins (js/solar-roof.js)
  const dischmaRowA = model('dischmaRowA', buildDischmaRowA); // the houses along the Dischmastrasse, first row, by hand (js/dischma-row-a.js)
  const dischmaRowB = model('dischmaRowB', buildDischmaRowB); // the houses along the Dischmastrasse, outer row, by hand (js/dischma-row-b.js)
  const schulenPlatz = model('schulenPlatz', buildSchulenPlatz); // the school buildings of Davos Platz by hand (js/schulen-platz.js)
  if (!skipped('greenRoofs')) buildGreenRoofs(scene); // the lawns on garages and low wings (js/green-roofs.js)
  const promenadePlatz = model('promenadePlatz', buildPromenadePlatz); // the houses along the Promenade in Davos Platz by hand (js/promenade-platz.js)
  const promenadeDorf = model('promenadeDorf', buildPromenadeDorf); // the houses along the Promenade in Davos Dorf by hand (js/promenade-dorf.js)
  const promenadeNord = model('promenadeNord', buildPromenadeNord); // the houses along the Promenade between the Bristol and the Seehof by hand (js/promenade-nord.js)
  const promenadeMitte = model('promenadeMitte', buildPromenadeMitte); // the houses along the middle of the Promenade by hand (js/promenade-mitte.js)
  const talstrasse2 = model('talstrasse2', buildTalstrasse2); // the houses along the Talstrasse in Davos Platz west by hand (js/talstrasse-2.js)
  const talstrasse1 = model('talstrasse1', buildTalstrasse1); // the houses along the Talstrasse round the Sportzentrum by hand (js/talstrasse-1.js)
  const talstrasse3 = model('talstrasse3', buildTalstrasse3); // the houses along the Talstrasse from the Sportzentrum to Bünda by hand (js/talstrasse-3.js)
  const talstrasse4 = model('talstrasse4', buildTalstrasse4); // the houses along the Talstrasse from Bünda to Davos Dorf by hand (js/talstrasse-4.js)
  const mattastrasse1 = model('mattastrasse1', buildMattastrasse1); // the houses along the Mattastrasse in Davos Platz by hand (js/mattastrasse-1.js)
  const mattastrasse2 = model('mattastrasse2', buildMattastrasse2); // the houses along the Mattastrasse from the Kurpark to the Golf Club by hand (js/mattastrasse-2.js)
  const obereStrasse2 = model('obereStrasse2', buildObereStrasse2); // the houses along the Obere Strasse from the arthausHOTEL to the Post by hand (js/obere-strasse-2.js)
  const obereStrasse1 = model('obereStrasse1', buildObereStrasse1); // the houses along the Obere Strasse from the Club Hotel to the Kurpark by hand (js/obere-strasse-1.js)
  const ettingerPlatz = model('ettingerPlatz', buildEttingerPlatz); // the house of Ettinger Fashion in Davos Platz by hand (js/ettinger-platz.js)
  const schuleBuenda = model('schuleBuenda', buildSchuleBuenda); // the Schulhaus Bünda by hand (js/schule-buenda.js)
  const promenadeWest = model('promenadeWest', buildPromenadeWest); // the houses along the Promenade west of Davos Platz by hand (js/promenade-west.js)
  const promenadePlatzNord = model('promenadePlatzNord', buildPromenadePlatzNord); // the houses along the Promenade in Davos Platz north by hand (js/promenade-platz-nord.js)
  const promenadeMitte2 = model('promenadeMitte2', buildPromenadeMitte2); // more houses along the middle of the Promenade by hand (js/promenade-mitte-2.js)
  const promenadePlatz2 = model('promenadePlatz2', buildPromenadePlatz2); // more houses along the Promenade in Davos Platz by hand (js/promenade-platz-2.js)
  const promenadeDorfNord = model('promenadeDorfNord', buildPromenadeDorfNord); // the houses along the Promenade in Davos Dorf north by hand (js/promenade-dorf-nord.js)
  const altePost = model('altepost', buildAltePost); // the Alte Post at the Postplatz: the portal, the sgraffito (js/alte-post.js)
  const postCoop = model('postcoop', buildPostCoop); // the post office, the tower and the Coop at the Bahnhof Davos Platz (js/post-coop.js)
  const raetiaCenter = model('raetia', buildRaetiaCenter); // the Rätia Center on the Promenade: the zinc roof with its dormers, the copper band (js/raetia-center.js)
  const belvedere = model('belvedere', buildBelvedere); // the Grandhotel Belvédère: the balconies, the loggias, the old house with its dome (js/belvedere.js)
  const marienkirche = model('marienkirche', buildMarienkirche); // the Marienkirche: the tower with its quoins, belfry and spire, the nave and the transept (js/marienkirche.js)
  const bhfWest = model('bhfWest', buildBhfWest); // the ochre block with its stair tower on the Bahnhofstrasse across from the Coop, and its annex (js/bhf-west.js)
  const jakobshornBerg = model('jakobshornBerg', buildJakobshornBerg); // the Jakobshorn summit station: the pink drum, the brown cabin hall, the mast (js/jakobshorn-berg.js)
  const weissfluhjoch = model('weissfluhjoch', buildWeissfluhjoch); // the Weissfluhjoch: the SLF, the Parsenn restaurant, the stone tower, the station over the funicular's hall (js/weissfluhjoch.js)
  const jschalp = model('jschalp', buildJschalp); // Jschalp, the Jakobshornbahn's middle station: the red-portal Sektion 1 hall, the Restaurant Jschalp, the Sektion 2 station (js/jschalp.js)
  const schatzalp = model('schatzalp', buildSchatzalp); // the Berghotel Schatzalp: the long south front with its lying halls, the lettering, the porches (js/schatzalp.js)
  const schatzalpSolarien = model('schatzalpSolarien', buildSchatzalpSolarien); // the Solarium West and Ost at the ends of the Schatzalp's terrace (js/schatzalp-solarien.js)
  const schatzalpBergstation = model('schatzalpBergstation', buildSchatzalpBergstation); // the Schatzalpbahn's top station and the covered way (js/schatzalp-bergstation.js)
  const buenda = model('buenda', buildBuenda); // the Hotel Bünda: the chalet with its gable panel, balconies, terrace and the Bündastübli (js/buenda.js)
  const alpengold = model('alpengold', buildAlpengold); // the AlpenGold Hotel, the golden egg: its lattice shell, the glazed storey on V columns, the crown (js/alpengold.js)
  const waldhotel = model('waldhotel', buildWaldhotel); // the Waldhotel Davos, the Zauberberg's sanatorium as a hotel: the loggia front, the glazed top storey, the roof lettering (js/waldhotel.js)
  const flueela = model('flueela', buildFlueela); // the Hotel Flüela on the Bahnhofstrasse in Dorf: the Belle-Epoque front, the tower, the balconies, the canopy (js/flueela.js)
  const herzJesu = model('herzJesu', buildHerzJesu); // the Herz-Jesu-Kirche in Dorf: the nave, the rubble tower, the sgraffito porch (js/herz-jesu.js)
  const rathaus = model('rathaus', buildRathaus); // the Rathaus in Platz beside St. Johann: the tower with the communes' arms, the murals, the entrance (js/rathaus.js)
  const slf = model('slf', buildSlf); // the SLF head office on the Flüelastrasse: the PV-clad street wing, the canopy and pylon, the wings round the yard (js/slf.js)
  const pmod = model('pmod', buildPmod); // the PMOD/WRC observatory on the slope in Dorf: the cream institute house, its dome, the solar roof, the wing's gable (js/pmod.js)
  const concordia = model('concordia', buildConcordia); // the Hotel Concordia on the Promenade in Dorf: the pink front with its painted corners and frieze, the timber balconies (js/concordia.js)
  const mountainPlaza = model('mountainPlaza', buildMountainPlaza); // the Mountain Plaza Hotel at the west end of the Obere Strasse: the two balcony slabs, the pavilion, the entrance canopy (js/mountain-plaza.js)
  const tobelmuehle = model('tobelmuehle', buildTobelmuehle); // the Turnhalle Tobelmühle by the Primarschule: the concrete box, the zig-zag band over the glazing, the sports field on the roof, the spiral stairs (js/tobelmuehle.js)
  const national = model('national', buildNational); // the Hotel National on the Obere Strasse: the cream main block with its loggias and orange soffits, the tower, the mansard, the awning wing (js/national.js)
  const faerbi = model('faerbi', buildFaerbi); // the Sporthalle Färbi by the Landwasser: the brown hall over its polycarbonate band, the white entrance block with the name, the terrace (js/faerbi.js)
  const seebuel = model('seebuel', buildSeebuel); // the Hotel Seebüel at the Davosersee: the chalet, the glazed lake pavilion, the See Café, the red timber wing, the entrance (js/seebuel.js)
  const edelweiss = model('edelweiss', buildEdelweiss); // the Hotel Edelweiss above the Herz-Jesu-Kirche, by hand from photographs (js/edelweiss.js)
  const josephsHouse = model('josephsHouse', buildJosephsHouse); // the Hotel Joseph's House on the Promenade, by hand from photographs (js/josephs-house.js)
  const kulm = model('kulm', buildKulm); // Kessler's Kulm at the Wolfgang pass, by hand from photographs (js/kulm.js)
  const bolgenPlaza = model('bolgenPlaza', buildBolgenPlaza); // Bolgen Plaza at the foot of the Bolgen, by hand from photographs (js/bolgen-plaza.js)
  const aoFoundation = model('aoFoundation', buildAoFoundation); // the AO Foundation's research institute in Clavadel, by hand from photographs (js/ao-foundation.js)
  const youthpalace = model('youthpalace', buildYouthpalace); // the Youthpalace, the former sanatorium above Davos Platz, by hand from photographs (js/youthpalace.js)
  const flueelaHospiz = skipped('flueelaHospiz') ? { colliders: [] } : buildFlueelaHospiz(scene); // the Flüela Hospiz on the pass, by hand from photographs (js/flueela-hospiz.js)
  const rhbStations = model('rhbStations', buildRhbStations); // the RhB stations Wolfgang, Frauenkirch, Glaris, Monstein and Filisur, by hand from photographs (js/rhb-stations.js)
  const stationCanopies = skipped('stationCanopies') ? { colliders: [], setTime: NOOP } : buildStationCanopies(scene); // the platform roofs of Davos Dorf and Davos Platz, after photographs from the platforms (js/station-canopies.js)
  const hoehenweg = skipped('hoehenweg') ? { colliders: [] } : buildHoehenweg(scene); // the Parsennbahn's middle station Höhenweg and its restaurant, by hand from photographs (js/hoehenweg.js)
  const parsennRooms = skipped('parsennRooms') ? { colliders: [], update: NOOP } : buildParsennRooms(scene, { gaugeOf: (id) => BERGBAHNEN.funiculars.find((f) => f.id === id)?.gauge || 1.2, near: nearParts }); // its stations inside: queueing, changing, on to the Schiferbahn and the Gipfelbahn (js/parsenn-rooms.js)
  const jochTerrace = skipped('jochTerrace') ? { colliders: [], update: NOOP } : buildJochTerrace(scene, { controllers: () => worldHooks.controllers }); // the terrace before the restaurant up there: the tables, the parasols, the guests (js/weissfluhjoch-terrace.js)
  const subways = skipped('subways') ? { colliders: [] } : buildSubways(scene, nearParts); // the ways under the railway, the streets and a meadow (js/subways.js)
  const pischaDeck = skipped('pischaDeck') ? { colliders: [] } : buildPischaDeck(scene); // the Pischabahn's parking deck at Dörfji, two storeys to drive and walk on (js/pischa-deck.js)
  const langlaufzentrum = model('langlaufzentrum', buildLanglaufzentrum); // the cross-country centre Dario Cologna, by hand from photographs (js/langlaufzentrum.js)
  const bhfDorfUmgebung = model('bhfDorfUmgebung', buildBhfDorfUmgebung); // the houses round the station Davos Dorf, by hand from photographs (js/bhf-dorf-umgebung.js)
  const flueelastrasse = model('flueelastrasse', buildFlueelastrasse); // eight houses along the Flüelastrasse, by hand from photographs (js/flueelastrasse.js)
  const herti = model('herti', buildHerti); // the neighbours of the cross-country centre: Kindergarten Herti and four houses (js/herti.js)
  const buendaWest = model('buendaWest', buildBuendaWest); // the Bündastrasse's west part, ten houses by hand from photographs (js/buenda-west.js)
  const buendaOst = model('buendaOst', buildBuendaOst); // the Bündastrasse's east part, eleven houses by hand from photographs (js/buenda-ost.js)
  const museumstrasse = model('museumstrasse', buildMuseumstrasse); // the Museumstrasse, thirteen houses and two garages by hand (js/museumstrasse.js)
  const zentrumRest = model('zentrumRest', buildZentrumRest); // the last generic houses on the Kurgarten-, Guggerbach-, Tal-, Scaletta- and Mattastrasse (js/zentrum-rest.js)
  const dorfstrasse = model('dorfstrasse', buildDorfstrasse); // the Dorfstrasse, nineteen houses and the VBD depot by hand (js/dorfstrasse.js)
  const einzelbauten6 = model('einzelbauten6', buildEinzelbauten6); // the Krawattenhaus, the Rose, the Hotel Casanna, the Caselva and the SAMD's Aula by hand (js/einzelbauten-6.js)
  if (residential) markInit('ground, streets and landmark models');
  const hohePromenade = skipped('hohePromenade') ? { colliders: [] } : buildHohePromenade(scene, residentialOptions); // the houses along the Hohe Promenade by hand (js/hohe-promenade.js)
  const boertjistrasse = model('boertjistrasse', buildBoertjistrasse); // the Börtjistrasse's houses by hand (js/boertjistrasse.js)
  const hofstrasse = skipped('hofstrasse') ? { colliders: [] } : buildHofstrasse(scene, residentialOptions); // the Hofstrasse's houses, the Alpenhof and the farm buildings by hand (js/hofstrasse.js)
  const hoehwaldstrasse = skipped('hoehwaldstrasse') ? { colliders: [] } : buildHoehwaldstrasse(scene, residentialOptions); // the houses along the Höhwaldstrasse in Davos Dorf (js/hoehwaldstrasse.js)
  const gruenistrasse = skipped('gruenistrasse') ? { colliders: [] } : buildGruenistrasse(scene, residentialOptions); // the houses along the Grüenistrasse, with the Castelmont school and the Davosersonne (js/gruenistrasse.js)
  const skistrasse = model('skistrasse', buildSkistrasse); // the houses along the Skistrasse, with the Sport Hotel Bolgenschanze (js/skistrasse.js)
  const wolfgang = skipped('wolfgang') ? { colliders: [] } : buildWolfgang(scene, residentialOptions); // the hamlet of Wolfgang: the Dählenwaldstrasse and the Prättigauerstrasse (js/wolfgang.js)
  const seeufer = skipped('seeufer') ? { colliders: [] } : buildSeeufer(scene, residentialOptions); // the lakeside between Davos Dorf and Wolfgang, with the Oberst von Sprecher Haus (js/seeufer.js)
  const hochgebirgsklinik = model('hochgebirgsklinik', buildHochgebirgsklinik); // the Hochgebirgsklinik Davos at Wolfgang, its campus and staff houses (js/hochgebirgsklinik.js)
  const dorfNord = skipped('dorfNord') ? { colliders: [] } : buildDorfNord(scene, residentialOptions); // Davos Dorf north: the Tschuggenstrasse, the Seewerstrasse, the Château Bruxelles and the Calanda (js/dorf-nord.js)
  const dorfOst = skipped('dorfOst') ? { colliders: [] } : buildDorfOst(scene, residentialOptions); // Davos Dorf east: the Mühlestrasse, the Goristrasse, the Bedraweg and the upper Museumstrasse (js/dorf-ost.js)
  const dorfWest = skipped('dorfWest') ? { colliders: [] } : buildDorfWest(scene, residentialOptions); // Davos Dorf west: the Palüdastrasse, the Salzgäbastrasse and the Stockenstrasse (js/dorf-west.js)
  const schiaweg = skipped('schiaweg') ? { colliders: [] } : buildSchiaweg(scene, residentialOptions); // the Schiaweg, the Bobbahnstrasse and the Horlaubenstrasse, with the Schiarain and the New Apostolic Church (js/schiaweg.js)
  const turbanstrasse = skipped('turbanstrasse') ? { colliders: [] } : buildTurbanstrasse(scene, residentialOptions); // the Turbanstrasse, the Parkstrasse, the Alexander-Spengler-Strasse and the Ortstrasse (js/turbanstrasse.js)
  const edenstrasse = skipped('edenstrasse') ? { colliders: [] } : buildEdenstrasse(scene, residentialOptions); // the Edenstrasse, the Obere Strasse, the Strelastrasse and the Schatzalpstrasse, with the Esplanade and the Strela (js/edenstrasse.js)
  const albertistrasse = skipped('albertistrasse') ? { colliders: [] } : buildAlbertistrasse(scene, residentialOptions); // the Obere Albertistrasse, the Parkstrasse and the Grüenistrasse's west end, with the Hotel Larix and the Chesa Plonta (js/albertistrasse.js)
  const tobelmuehlestrasse = skipped('tobelmuehlestrasse') ? { colliders: [] } : buildTobelmuehlestrasse(scene, residentialOptions); // the Tobelmühlestrasse, the Rosenhügelweg, the Schulstrasse and the Eisbahnstrasse, with the GKB, the Merkatorium and the Molkerei (js/tobelmuehlestrasse.js)
  const jenatschstrasse = skipped('jenatschstrasse') ? { colliders: [] } : buildJenatschstrasse(scene, residentialOptions); // the Jörg-Jenatsch-Strasse, the Alte Flüelastrasse and the Dorfstrasse, with the Parsennresidenz, the Sporthof and the post office in Dorf (js/jenatschstrasse.js)
  const rossweidstrasse = skipped('rossweidstrasse') ? { colliders: [] } : buildRossweidstrasse(scene, residentialOptions); // the Rossweidstrasse, the Scalettastrasse, the Symondsstrasse and the Aelastrasse, with the Scarlett, am Hof and the Bellagio (js/rossweidstrasse.js)
  const wildenerstrasse = skipped('wildenerstrasse') ? { colliders: [] } : buildWildenerstrasse(scene, residentialOptions); // the Wildenerstrasse, the Färbistrasse, the Maienstrasse and the Dammweg (js/wildenerstrasse.js)
  const bolgenstrasse = skipped('bolgenstrasse') ? { colliders: [] } : buildBolgenstrasse(scene, residentialOptions); // the Tanzbühlstrasse, the Bolgenstrasse and the Brämabüelstrasse, with Adula, the Bolgenhof and the farms up the Bolgenstrasse (js/bolgenstrasse.js)
  if (!skipped('bolgenstrasse')) buildBrewery(scene); // the Davoser Craft Beer's gate and yard in its old slaughterhouse (js/craft-beer-brewery.js)
  const landwasserstrasse = skipped('landwasserstrasse') ? { colliders: [] } : buildLandwasserstrasse(scene, residentialOptions); // the Landwasserstrasse, Crestannes and the Clavadelerstrasse, with the KMA's halls (js/landwasserstrasse.js)
  const laerchenring = skipped('laerchenring') ? { colliders: [] } : buildLaerchenring(scene, residentialOptions); // the Lärchenring, the Brämabüelstrasse, the Skistrasse and the Talstrasse's east end, with the Pfarrhaus, the Campanula and the Suvretta (js/laerchenring.js)
  const riedstrasse = skipped('riedstrasse') ? { colliders: [] } : buildRiedstrasse(scene, residentialOptions); // the Riedstrasse, the Flurstrasse and the Lärchenring's lower loop, with the Firnblick and Talstrasse 28 (js/riedstrasse.js)
  const hertistrasse = skipped('hertistrasse') ? { colliders: [] } : buildHertistrasse(scene, residentialOptions); // the Hertistrasse, the Linardstrasse and the Talstrasse by the golf course, with the Hertihof, Riedwiese and the Carlton am Golfplatz (js/hertistrasse.js)
  const alteinring = skipped('alteinring') ? { colliders: [] } : buildAlteinring(scene, residentialOptions); // the Alteinring, the Alteinstrasse, the Reginaweg and the upper Scalettastrasse, with the Golfresidenz, the Hotel Elli and the Villa Davosia (js/alteinring.js)
  const spinnelenweg = skipped('spinnelenweg') ? { colliders: [] } : buildSpinnelenweg(scene, residentialOptions); // the Dischmastrasse, the Bündastrasse, the Spinnelenweg and the Mühlestrasse, with the Bünda-Brücke and the Bünda-Mühle (js/spinnelenweg.js)
  const panoramaHotel = model('panoramaHotel', buildPanoramaHotel); // the Panorama Hotel on the Promenade: the slab with its painted loggia fronts, the café pavilion, the terrace and the garage deck (js/panorama-hotel.js)
  const seewiesenstrasse = skipped('seewiesenstrasse') ? { colliders: [] } : buildSeewiesenstrasse(scene, residentialOptions); // the Seewiesenstrasse, the Parsennstrasse, the Pischastrasse and the Stillistrasse, with the Nino Unold garage, Chesa Nova and Zur Stilli (js/seewiesenstrasse.js)
  const nachzuegler = model('nachzuegler', buildNachzuegler); // the last four generic houses of the town: Sonnenborn, Larix, Mattawaldstrasse 4 and the HCD training hall (js/nachzuegler.js)
  const anemonenweg = skipped('anemonenweg') ? { colliders: [] } : buildAnemonenweg(scene, residentialOptions); // the small houses, chalets and garages along the Edenstrasse, Obere Strasse, Edelweissweg and Anemonenweg (js/anemonenweg.js)
  const erbalpweg = skipped('erbalpweg') ? { colliders: [] } : buildErbalpweg(scene, residentialOptions); // the stables, chalets and garages along the Erbalpweg, Grüenialpweg, Obere Albertistrasse and the Promenade's west end (js/erbalpweg.js)
  const bobbahnstrasse = skipped('bobbahnstrasse') ? { colliders: [] } : buildBobbahnstrasse(scene, residentialOptions); // the small houses, villas and garages along the Schatzalpstrasse, Bobbahnstrasse, Obere Strasse and Guggerbachstrasse (js/bobbahnstrasse.js)
  const arbaweg = skipped('arbaweg') ? { colliders: [] } : buildArbaweg(scene, residentialOptions); // the small houses, chalets, barns and garages along the Arbaweg, Tschuggenstrasse, Dorfstrasse and Seewerstrasse (js/arbaweg.js)
  const crestannes = skipped('crestannes') ? { colliders: [] } : buildCrestannes(scene, residentialOptions); // the chalets, barns and garages along the Crestannes, Landwasserstrasse, Brüchweg and Clavadelerstrasse (js/crestannes.js)
  const eggastrasse = skipped('eggastrasse') ? { colliders: [] } : buildEggastrasse(scene, residentialOptions); // the chalets, small houses and blocks along the Börtjistrasse, Eggastrasse, Salzgäbastrasse and Stockenstrasse (js/eggastrasse.js)
  const spitalweg = skipped('spitalweg') ? { colliders: [] } : buildSpitalweg(scene, residentialOptions); // the small houses, pairs, barns and garages along the Färbistrasse, Spitalweg, Dammweg and Maienstrasse (js/spitalweg.js)
  const obereHofstrasse = skipped('obereHofstrasse') ? { colliders: [] } : buildObereHofstrasse(scene, residentialOptions); // the small houses, chalets, barns and garages along the Hofstrasse, Obere Hofstrasse, Färbistrasse and Landwasserstrasse (js/obere-hofstrasse.js)
  const talstrasse = skipped('talstrasse') ? { colliders: [] } : buildTalstrasse(scene, residentialOptions); // the small houses, chalets, garages and barns along the Talstrasse, Hofstrasse, Bolgenstrasse and Dammweg (js/talstrasse.js)
  const foehrenweg = skipped('foehrenweg') ? { colliders: [] } : buildFoehrenweg(scene, residentialOptions); // the small houses, pairs, garages and stables along the Heimstrasse, Föhrenweg, Riedstrasse and Talstrasse (js/foehrenweg.js)
  const mattastrasse = model('mattastrasse', buildMattastrasse); // the small houses, chalets, garages, carports and stables along the Lärchenring, Mattastrasse, Skistrasse, Gämpeweg and Jatzstrasse (js/mattastrasse.js)
  const schwarzhornweg = skipped('schwarzhornweg') ? { colliders: [] } : buildSchwarzhornweg(scene, residentialOptions); // the small houses, farms, stables, garages and the Solaria rows along the Dischmastrasse, Schwarzhornweg, Schiaweg and Spinnelenweg (js/schwarzhornweg.js)
  const bedraweg = skipped('bedraweg') ? { colliders: [] } : buildBedraweg(scene, residentialOptions); // the row houses, chalets, stables, garages and the Bünda lift station along the Bündastrasse, Bedraweg, Stillistrasse and Dischmastrasse (js/bedraweg.js)
  const mattawaldstrasse = skipped('mattawaldstrasse') ? { colliders: [] } : buildMattawaldstrasse(scene, residentialOptions); // the farms, chalets, stables, the Strandbad and the Wolfgang shop along the Mattawaldstrasse, Ob dem Seeweg and Prättigauerstrasse (js/mattawaldstrasse.js)
  const daehlenwaldstrasse = skipped('daehlenwaldstrasse') ? { colliders: [] } : buildDaehlenwaldstrasse(scene, residentialOptions); // the farms, Walser houses, chalets and the Drusatscha huts around Davos Wolfgang and the Dählenwald (js/daehlenwaldstrasse.js)
  const strelaalpstrasse = model('strelaalpstrasse', buildStrelaalpstrasse); // the Strela Alp, the farms, stables and chalets on the slopes above Platz and Dorf, west side (js/strelaalpstrasse.js)
  const oberhoefji = skipped('oberhoefji') ? { colliders: [] } : buildOberhoefji(scene, residentialOptions); // the farms, chalets, Chalet Velo and Haus Surlej at the Flüela valley's mouth, Oberhöfji and the Höhwaldstrasse (js/oberhoefji.js)
  const bueelweg = skipped('bueelweg') ? { colliders: [] } : buildBueelweg(scene, residentialOptions); // the Solaria estate, chalets, Walser houses and stables along the Büelweg, Duchliweg and Dischmastrasse (js/bueelweg.js)
  const clavadeleralp = skipped('clavadeleralp') ? { colliders: [] } : buildClavadeleralp(scene, residentialOptions); // the alp huts, stables, Villa Guarda, Chalet Schatzalp, the Fuxägufer and the Clavadeler Alp on the slopes south and west of Platz (js/clavadeleralp.js)
  const inDenBueelen = skipped('inDenBueelen') ? { colliders: [] } : buildInDenBueelen(scene, residentialOptions); // the chalets, Walser houses, barns and the Dischmastrasse 61 block In den Büelen, at the Duchliweg, Mattawald and Ischlag (js/in-den-bueelen.js)
  const dischmaweg = skipped('dischmaweg') ? { colliders: [] } : buildDischmaweg(scene, residentialOptions); // the Shima and its yurts, farms, chalets and Walser houses at the Dischma valley's entrance (js/dischmaweg.js)
  const staflerstrasse = skipped('staflerstrasse') ? { colliders: [] } : buildStaflerstrasse(scene, residentialOptions); // the Stafelalp huts, the Berghaus Stafelalp, the Chummeralp and the farms along the Staflerstrasse and Mattaweg above Frauenkirch (js/staflerstrasse.js)
  const laerchenweg = skipped('laerchenweg') ? { colliders: [] } : buildLaerchenweg(scene, residentialOptions); // the Chummeralp huts, the Lärchenweg's and Chuchiweg's farms, Spina and the sewage works at the Höfjistrasse (js/laerchenweg.js)
  const lengmattastrasse = skipped('lengmattastrasse') ? { colliders: [] } : buildLengmattastrasse(scene, residentialOptions); // Frauenkirch village: the school, the Pfarrhaus, the sawmill and the farms along the Lengmattastrasse, Schulhausweg and Lusiweg (js/lengmattastrasse.js)
  const bordweg = skipped('bordweg') ? { colliders: [] } : buildBordweg(scene, residentialOptions); // the Hotel Lengmatta and the farms along the Bordweg, Sutziweg and the upper Lengmattastrasse, Frauenkirch south (js/bordweg.js)
  const gadenstattweg = skipped('gadenstattweg') ? { colliders: [] } : buildGadenstattweg(scene, residentialOptions); // Frauenkirch north: the church with its avalanche wedge, the Hotel Post, the Gadenstattweg, the concrete and gravel works on the Sertigerstrasse and Islen (js/gadenstattweg.js)
  const bruechweg = skipped('bruechweg') ? { colliders: [] } : buildBruechweg(scene, residentialOptions); // Clavadel: the Zürcher Höhenklinik's yellow block and staff house, the Naturfreundehaus, Chalet Waldruh, the Clavadeleralp restaurant and the farms along the Brüchweg (js/bruechweg.js)
  const eggaBodenstrasse = skipped('eggaBodenstrasse') ? { colliders: [] } : buildEggaBodenstrasse(scene, residentialOptions); // the farms, the Sertig school and the restaurant along the Clavadelerstrasse, Egga-Bodenstrasse and Sertigerstrasse above Clavadel (js/egga-bodenstrasse.js)
  const junkerbodenstrasse = skipped('junkerbodenstrasse') ? { colliders: [] } : buildJunkerbodenstrasse(scene, residentialOptions); // Islen, Junkerboden, the Waldalpen huts, the Hubelhütte and the new Clavadel houses along the Clavadelerstrasse and Landwasserstrasse (js/junkerbodenstrasse.js)
  const baerentalerstrasse = skipped('baerentalerstrasse') ? { colliders: [] } : buildBaerentalerstrasse(scene, residentialOptions); // the Bärentaler Alp's huts, the barns and chalets along the Bärentalerstrasse, Hitzenboden and Aegertaweg, Glaris west (js/baerentalerstrasse.js)
  const hitzenbodenstrasse = skipped('hitzenbodenstrasse') ? { colliders: [] } : buildHitzenbodenstrasse(scene, residentialOptions); // the Rinerlodge, the joinery, the Riedweg's houses and the farms of Hitzenboden and the Chumma, Glaris (js/hitzenbodenstrasse.js)
  const chegelplatz = skipped('chegelplatz') ? { colliders: [] } : buildChegelplatz(scene, residentialOptions); // Glaris village centre: the Hotel Zur Alten Post, the school, the hall, the parsonage and the houses round the Chegelplatz and Ortolfistrasse (js/chegelplatz.js)
  const ortolfistrasse = skipped('ortolfistrasse') ? { colliders: [] } : buildOrtolfistrasse(scene, residentialOptions); // Glaris south: the church St. Nikolaus with its copper spire and churchyard wall, the power station, the Alte Mühle and the farms towards Rüti and Monstein (js/ortolfistrasse.js)
  const chummastrasse = skipped('chummastrasse') ? { colliders: [] } : buildChummastrasse(scene, residentialOptions); // the Gasthaus Mühle with its name, the Chumma's and Zün's farms and the Höfjistrasse between Frauenkirch and Glaris (js/chummastrasse.js)
  const riedweg = skipped('riedweg') ? { colliders: [] } : buildRiedweg(scene, residentialOptions); // the Sporthotel Spinabad with its name, the Blockhuus, the Restaurant Mühle at the bridge and the farms along the Riedweg and Chummastrasse, Glaris north (js/riedweg.js)
  const spinerstrasse = skipped('spinerstrasse') ? { colliders: [] } : buildSpinerstrasse(scene, residentialOptions); // Spina above Glaris: the Restaurant Spina with its board, the Walserhof, the Tomischhus and the farms of the Bordstrasse, Spinerstrasse and Wissigenboden (js/spinerstrasse.js)
  const leidbachalpstrasse = skipped('leidbachalpstrasse') ? { colliders: [] } : buildLeidbachalpstrasse(scene, residentialOptions); // the Rinerhorn's alps: Kännelen, Leidbachalp, Rieberalp and the Bergrestaurant Jatzmeder (js/leidbachalpstrasse.js)
  const aussergasse = skipped('aussergasse') ? { colliders: [] } : buildAussergasse(scene, residentialOptions); // Wiesen village centre west: the Walser houses, chalets and village houses of about 1900 along the Aussergasse, Hauptstrasse and the Schluochtwege, and the barns below (js/aussergasse.js)
  const obergasse = skipped('obergasse') ? { colliders: [] } : buildObergasse(scene, residentialOptions); // Wiesen east: the Hotel Sonnenhalde with its Dependance and the long row of Walser houses, chalets and barns along the Obergasse (js/obergasse.js)
  const filisur = skipped('filisur') ? { colliders: [] } : buildFilisur(scene, residentialOptions); // the houses, farms, barns, sheds and greenhouses of Filisur (js/filisur-data.js)
  const schmitten = skipped('schmitten') ? { colliders: [] } : buildSchmitten(scene, residentialOptions); // Schmitten in the Albula valley (js/schmitten-data.js)
  const laret = skipped('laret') ? { colliders: [] } : buildLaret(scene, residentialOptions); // Davos Laret, the houses north of the Wolfgang pass and the huts of the Parsenn (js/laret-data.js)
  const wiesenHauptstrasse = skipped('wiesenHauptstrasse') ? { colliders: [] } : buildWiesenHauptstrasse(scene, residentialOptions); // Wiesen village centre: the church with its white tower and slate spire, the Volg and post office, the Landgasthof Cavja, the joinery and the houses down to the station (js/wiesen-hauptstrasse.js)
  const chruezaweg = skipped('chruezaweg') ? { colliders: [] } : buildChruezaweg(scene, residentialOptions); // Wiesen outer village west: the Kinderhotel Muchetta, the Walser houses and chalets along the Chrüzaweg and Aussergasse and the barns of the Hauptstrasse's west end (js/chruezaweg.js)
  const bodaweg = skipped('bodaweg') ? { colliders: [] } : buildBodaweg(scene, residentialOptions); // Wiesen east: the Walser houses, chalets and the cattle stable of the upper Obergasse, the Büelweg and the Bodaweg (js/bodaweg.js)
  const jenisberg = skipped('jenisberg') ? { colliders: [] } : buildJenisberg(scene, residentialOptions); // Jenisberg across the gorge with its church and churchyard wall, the Gässälibeiz, and Wiesen's upper village, school and sawmill by the station (js/jenisberg.js)
  const obererSchluochtweg = skipped('obererSchluochtweg') ? { colliders: [] } : buildObererSchluochtweg(scene, residentialOptions); // Wiesen upper village: the Hotel Bellevue with its name, the old post office and the houses along the Riedweg, Aussergasse, Hauptstrasse and Oberer Schluochtweg (js/oberer-schluochtweg.js)
  const tschuggen = skipped('tschuggen') ? { colliders: [] } : buildTschuggen(scene, residentialOptions); // the upper Flüela valley: the chapel Maria zum Schnee at Tschuggen with its pointed windows and ridge turret, the Gasthaus zum Tschuggen and the Gasthaus Alpenrose with their names, the Wägerhus and the kiosk on the pass (js/tschuggen.js)
  const wiesnerAlpweg = skipped('wiesnerAlpweg') ? { colliders: [] } : buildWiesnerAlpweg(scene, residentialOptions); // the Wiesner Alp's log huts and stables and the chalets and barns along the Riedweg, Unterer and Oberer Riedweg below Wiesen (js/wiesner-alpweg.js)
  const flueelamederweg = skipped('flueelamederweg') ? { colliders: [] } : buildFlueelamederweg(scene, residentialOptions); // the lower Flüela valley: the Mäderbeiz with its board, the farms of Waldji, Pedra and Dörfji and the alp huts up to Flüelameder (js/flueelamederweg.js)
  const oberalpstrasse = skipped('oberalpstrasse') ? { colliders: [] } : buildOberalpstrasse(scene, residentialOptions); // Monstein east: the Veltlinerstübli, the Mengahus, the Walser houses of Furra and Chäscher, the sawmill and the Oberalp's huts with the OberalpTraum (js/oberalpstrasse.js)
  const guferstrasse = skipped('guferstrasse') ? { colliders: [] } : buildGuferstrasse(scene, residentialOptions); // Monstein village centre: the church with its clock tower and round-arched windows, the BierVision brewery with its boards, the Hotel Ducan with its carved balconies, the fire station and the huts of the Hauderalp and Oberalp (js/guferstrasse.js)
  const kirchenstrasse = skipped('kirchenstrasse') ? { colliders: [] } : buildKirchenstrasse(scene, residentialOptions); // Monstein village west: the church St. Peter with its clock tower and slate spire, the school, the parsonage, the Gemeindestube and the Walser houses of the Unterdorf and the Hauptstrasse (js/kirchenstrasse.js)
  const schmelzboden = skipped('schmelzboden') ? { colliders: [] } : buildSchmelzboden(scene, residentialOptions); // the Schmelzboden with the Gasthaus and the Bergbaumuseum Graubünden and their lettering, the shooting range and the farms of the Hofweg below Monstein, and the Alp Nova's huts (js/schmelzboden.js)
  const hautweg = skipped('hautweg') ? { colliders: [] } : buildHautweg(scene, residentialOptions); // the houses on the upper Hautweg, the Berggasthaus Heimeli, and the summit buildings of the Weissfluhgipfel (js/hautweg.js)
  const inneralpstrasse = skipped('inneralpstrasse') ? { colliders: [] } : buildInneralpstrasse(scene, residentialOptions); // the alps of the Inneralp above Monstein, the Alp Nova's huts, the Rinerhorn's alps and the farms and chalets of Clavadel's Wytiweg (js/inneralpstrasse.js) (js/inneralpstrasse.js)
  const stafelalp = skipped('stafelalp') ? { colliders: [] } : buildStafelalp(scene, residentialOptions); // the alps and hamlets above Frauenkirch and in the Sertig's mouth: Chüpfen, Stadel, Teufi, Eggali, Boden, the Stadleralp, the Eggameder and the Restaurant Güggel (js/stafelalp.js) (js/stafelalp.js)
  const sertigerstrasse = skipped('sertigerstrasse') ? { colliders: [] } : buildSertigerstrasse(scene, residentialOptions); // the lower Sertig valley: the farms of Litzi, Wyti, Rüti, Büel and Gaschurna, the alps of the Bäbi and the Witialp, and the Sertig Dörfli's church (js/sertigerstrasse.js) (js/sertigerstrasse.js)
  const dischmaUnten = skipped('dischmaUnten') ? { colliders: [] } : buildDischmaUnten(scene, residentialOptions); // the lower Dischma valley: its Walser farms, the old schoolhouse, the chalets of the Dischmastrasse and the Jatzhütte on the Jakobshorn (js/dischma-unten.js) (js/dischma-unten.js)
  const parsenn = skipped('parsenn') ? { colliders: [] } : buildParsenn(scene, residentialOptions); // the Parsennhütte, the Totalp's chair hall, the Mungga Hütta and the huts by the lifts (js/parsenn.js)
  const dischmaOben = skipped('dischmaOben') ? { colliders: [] } : buildDischmaOben(scene, residentialOptions); // the upper Dischma valley: the Teufi with its restaurant, the Gulerigen houses, the Dürrboden, the alps on the Flüela side and the Pischa's service building (js/dischma-oben.js) (js/dischma-oben.js)
  const sertigDoerfli = skipped('sertigDoerfli') ? { colliders: [] } : buildSertigDoerfli(scene, residentialOptions); // the upper Sertig valley: Sertig Dörfli with the Restaurant Bergführer, Sand with the Walserhuus, Hinter den Eggen, Sutzi and the Chlein Alpa (js/sertig-doerfli.js) (js/sertig-doerfli.js)
  const chueealp = skipped('chueealp') ? { colliders: [] } : buildChueealp(scene, residentialOptions); // the remote alps of the Dischma and the Sertig: the Chüealp, Gadme, Am Rin, the Wisenalp with its Alpbeiz, the Schürlialp, the Berggasthaus Dürrboden and the Grialetsch hut (js/chueealp.js) (js/chueealp.js)
  // This synchronous block adds the bespoke buildings. Their collision outlines are stored separately.
  const bespokeBuildings = new Set(scene.children.slice(firstBuilding)); // (js/static-draws.js records what stands still of them)
  const staticBuildings = new Set(scenery ? bespokeBuildings : []);
  if (residential) {
    compact(staticBuildings);
    boot.stage('residential shells');
    residential.finishShells();
    // (without the phone's scenery queue: the streets round the start in detail before the first frame, the rest of
    // the radius while playing)
    if (!scenery) {
      const saved = FRESH_GTA ? null : SAVED_PLAYER?.entities?.[SAVED_PLAYER.activeMode];
      const at = Number.isFinite(saved?.x) && Number.isFinite(saved?.z) ? saved : FIRST_START;
      await residential.prime(at.x, at.z, 150);
    }
    markInit('residential shells');
  }
  const stJohann = skipped('stjohann') ? { colliders: [], setTime: NOOP } : buildStJohann(scene); // the church of St. Johann, the twisted spire, its dials at the game's time (js/st-johann.js)
  markInit('cityGrid');
  await breathe();
  // The relief around the city, out to the Alps (swissALTIRegio)
  try {
    // (the mobile profile: first of the deferred scenery, after the first frame, its build's garbage apart from the town's)
    if (!skipped('surroundings')) {
      if (QUALITY.deferScenery) deferred.unshift({ name: 'surroundings', build: () => buildSurroundings(scene, scenery?.wait) });
      else await buildSurroundings(scene);
    }
  } catch (error) {
    console.warn('[surroundings] the horizon stays empty:', error);
  }
  markInit('surroundings');
  await breathe();
  const noVehicles = () => ({ bodies: [], group: null, update: NOOP, collidePlayer: NOOP });
  await loading.built('rails', msg('Laying the tracks…', 'Die Gleise werden verlegt …'));
  const trams = skipped('traffic') ? noVehicles() : buildTrams(scene);
  if (world && !skipped('traffic')) world.addBuilder(trackBuilder()); // (the track bed cell by cell round the player, js/world-stream.js)
  const rhb = skipped('rhb') ? noVehicles() : buildRhB(scene);
  buildTunnels(scene);
  const bergbahnen = skipped('bergbahnen') ? { update: NOOP } : buildBergbahnen(scene); // Parsennbahn, Schatzalpbahn, Jakobshornbahn and the ski lifts
  if (parkTreeSites) console.info('[lifts] trees cleared from their lanes', JSON.stringify(bergbahnen.clearTrees?.(parkTreeSites) || {}));
  if (!skipped('details')) buildAirObstacles(scene); // the power lines, material cables and masts of the BAZL's obstacle register
  const vbd = skipped('traffic') ? noVehicles() : buildVBD(scene, { clock: gameClock }); // the VBD's and PostAuto's buses on their lines, by the timetable
  const levelCrossings = skipped('rhb') ? noVehicles() : buildLevelCrossings(scene, rhb); // booms and flashing lights where roads cross the RhB
  markInit('trams');
  await breathe();
  const { colliders: landmarkColliders } = buildLandmarks(scene);
  const viaducts = skipped('viaducts') ? { colliders: [] } : buildViaducts(scene, nearParts); // the RhB's stone viaducts at Wiesen and before Filisur, the track on their surveyed decks (js/viaduct.js)
  const avalancheBarriers = skipped('walls') || !QUALITY.extras ? { colliders: [] } : buildAvalancheBarriers(scene); // the snow bridges on the slopes over the town (js/avalanche-barriers.js)
  const streetWalls = skipped('walls') ? { colliders: [] } : buildStreetWalls(scene); // the retaining walls along the streets, standing in the terrain's cuts (js/street-walls.js)
  buildHelipad(scene); // the Rega pad on the roof of the Spital Davos, the helicopter lands on it (js/helipad.js)
  markInit('landmarks');
  // Real swissBUILDINGS3D volumes stream in nearest first (the rest keeps loading while playing); the OSM-extruded
  // buildings remain the fallback when swisstopo's tiles can't be reached.
  let swissBuildings = null;
  let swissStream = null;
  let buildingsSettled = false;
  try {
    boot.stage('swissbuildings3d index');
    const savedSpawn = FRESH_GTA ? null : SAVED_PLAYER?.entities?.[SAVED_PLAYER.activeMode];
    // The SWISSIMAGE orthophotos stream onto the terrain chunks meanwhile, nearest first
    placeTerrainBlocks(Number.isFinite(savedSpawn?.x) ? savedSpawn : FIRST_START); // (which chunks need a photograph at all)
    drapeTerrainOrthophotos(cityGrid.terrainMeshes || [], { center: Number.isFinite(savedSpawn?.x) ? savedSpawn : FIRST_START })
      .then((n) => console.info(`[swissimage] ${n} terrain chunks draped`))
      .catch((error) => console.warn('[swissimage] draping:', error));
    // (?qset=skip:buildings: no swissBUILDINGS3D, and no OSM buildings in their place either, see buildCityBlocks below)
    if (skipped('buildings')) throw new Error('skipped (?qset=skip:buildings)');
    const stream = swissStream = streamSwissBuildings(scene, {
      center: Number.isFinite(savedSpawn?.x) ? savedSpawn : FIRST_START,
      nearRadius: QUALITY.buildingNear, concurrency: QUALITY.buildingLoads,
      deferDistant: !!scenery,
      waitForFrame: scenery?.wait,
      // (`near`: the tiles around the player the start waits for; the rest of the valley's come in while playing)
      onProgress: (done, total, near) => {
        if (!swissBuildings) boot.stage(`swissbuildings3d ${done}/${near} (of ${total})`);
        if (!swissBuildings) loading.say(msg('Raising the houses around you {done}/{near}…', 'Die Häuser um dich herum entstehen {done}/{near} …', { done: Math.min(done, near), near }));
      }
    });
    swissBuildings = await stream.ready;
    // Once every building tile is in, the shop signs move onto the real facades (the OSM footprints differ)
    // (and then nothing reads the buildings' vertices on the CPU any more: their arrays may go, see releaseStatic below)
    stream.done.then(() => shops.refine(stream.group)).catch((error) => console.warn('[shops] facades:', error))
      .finally(() => { buildingsSettled = true; });
  } catch (error) {
    if (scenery && swissStream) {
      swissStream.endWarmup();
      scene.remove(swissStream.group);
      swissStream = null;
    }
    if (skipped('buildings')) console.info('[swissbuildings3d] skipped (?qset=skip:buildings)');
    else console.warn('[swissbuildings3d] falling back to OSM buildings:', error);
  }
  markInit('swissbuildings3d');
  const cityBlocks = buildCityBlocks(scene, { bag: !!swissBuildings || skipped('buildings'), covered: residential?.covered });
  if (skipped('buildings')) scene.remove(cityBlocks.group); // (the colliders stay)
  markInit('blocks');
  await breathe();
  if (world) await world.settle(); // (the track bed and the car parks of the start's cells: their colliders below)
  nearParts?.prime(WORLD.x, WORLD.z);
  const allColliders = [...openParsennWalls(liftColliders([...landmarkColliders, ...seehornColliders(), ...(bergbahnen.colliders || []), ...jochTerrace.colliders, ...cityBlocks.colliders, ...(cityGrid.colliders || []), ...parking.colliders, ...stJohann.colliders, ...detailHouses.colliders, ...landmarkBuildings.colliders, ...viaducts.colliders, ...streetWalls.colliders, ...avalancheBarriers.colliders, ...pfadiheim.colliders, ...spital.colliders, ...samd.colliders, ...kongressHotel.colliders, ...unold.colliders, ...kirchnerMuseum.colliders, ...centralSporthotel.colliders, ...seehof.colliders, ...ameron.colliders, ...schweizerhof.colliders, ...hiltonGardenInn.colliders, ...meierhof.colliders, ...montana.colliders, ...sportHotelParsenn.colliders, ...symondpark.colliders, ...buendnerhof.colliders, ...hotelPostMorosani.colliders, ...grischa.colliders, ...casaBellina.colliders, ...stTheodul.colliders, ...turmhotelVictoria.colliders, ...gredighaus.colliders, ...villaVecchia.colliders, ...schneiders.colliders, ...hotelAltePost.colliders, ...hausFrohsinn.colliders, ...schneidersChalet.colliders, ...pischa.colliders, ...weber.colliders, ...migrosDorf.colliders, ...sparDorf.colliders, ...bubenbrunnen.colliders, ...parsennbahnTal.colliders, ...feuerwehrDorf.colliders, ...parsennGada.colliders, ...talstrasseBlock.colliders, ...talstrasseChalet.colliders, ...felina.colliders, ...kuenzli.colliders, ...sunnabelle.colliders, ...duchliStall.colliders, ...davosBiogas.colliders, ...solariapark.colliders, ...ettingerSport.colliders, ...seeliPark.colliders, ...hardRockHotel.colliders, ...tinzenblick.colliders, ...pauluskirche.colliders, ...schweizerhaus.colliders, ...fegDavos.colliders, ...pischaTerminal.colliders, ...clubHotel.colliders, ...bristol.colliders, ...hofmaenner.colliders, ...europeBlock.colliders, ...promenadeMansard.colliders, ...clubHotelTower.colliders, ...dischmaRowA.colliders, ...dischmaRowB.colliders, ...schulenPlatz.colliders, ...promenadePlatz.colliders, ...promenadeDorf.colliders, ...promenadeNord.colliders, ...promenadeMitte.colliders, ...talstrasse2.colliders, ...talstrasse1.colliders, ...talstrasse3.colliders, ...talstrasse4.colliders, ...mattastrasse1.colliders, ...mattastrasse2.colliders, ...obereStrasse2.colliders, ...obereStrasse1.colliders, ...ettingerPlatz.colliders, ...schuleBuenda.colliders, ...promenadeWest.colliders, ...promenadePlatzNord.colliders, ...promenadeMitte2.colliders, ...promenadePlatz2.colliders, ...promenadeDorfNord.colliders, ...altePost.colliders, ...postCoop.colliders, ...raetiaCenter.colliders, ...belvedere.colliders, ...marienkirche.colliders, ...bhfWest.colliders, ...jakobshornBerg.colliders, ...weissfluhjoch.colliders, ...jschalp.colliders, ...schatzalp.colliders, ...schatzalpSolarien.colliders, ...schatzalpBergstation.colliders, ...buenda.colliders, ...alpengold.colliders, ...waldhotel.colliders, ...flueela.colliders, ...herzJesu.colliders, ...rathaus.colliders, ...slf.colliders, ...pmod.colliders, ...concordia.colliders, ...mountainPlaza.colliders, ...tobelmuehle.colliders, ...national.colliders, ...faerbi.colliders, ...seebuel.colliders, ...edelweiss.colliders, ...josephsHouse.colliders, ...kulm.colliders, ...bolgenPlaza.colliders, ...aoFoundation.colliders, ...youthpalace.colliders, ...flueelaHospiz.colliders, ...rhbStations.colliders, ...stationCanopies.colliders, ...hoehenweg.colliders, ...pischaDeck.colliders, ...subways.colliders, ...langlaufzentrum.colliders, ...bhfDorfUmgebung.colliders, ...flueelastrasse.colliders, ...herti.colliders, ...buendaWest.colliders, ...buendaOst.colliders, ...museumstrasse.colliders, ...zentrumRest.colliders, ...dorfstrasse.colliders, ...einzelbauten6.colliders, ...hohePromenade.colliders, ...boertjistrasse.colliders, ...hofstrasse.colliders, ...hoehwaldstrasse.colliders, ...gruenistrasse.colliders, ...skistrasse.colliders, ...wolfgang.colliders, ...seeufer.colliders, ...hochgebirgsklinik.colliders, ...dorfNord.colliders, ...dorfOst.colliders, ...dorfWest.colliders, ...schiaweg.colliders, ...turbanstrasse.colliders, ...edenstrasse.colliders, ...albertistrasse.colliders, ...tobelmuehlestrasse.colliders, ...jenatschstrasse.colliders, ...rossweidstrasse.colliders, ...wildenerstrasse.colliders, ...bolgenstrasse.colliders, ...landwasserstrasse.colliders, ...laerchenring.colliders, ...riedstrasse.colliders, ...hertistrasse.colliders, ...alteinring.colliders, ...spinnelenweg.colliders, ...panoramaHotel.colliders, ...seewiesenstrasse.colliders, ...nachzuegler.colliders, ...anemonenweg.colliders, ...erbalpweg.colliders, ...bobbahnstrasse.colliders, ...arbaweg.colliders, ...crestannes.colliders, ...eggastrasse.colliders, ...spitalweg.colliders, ...obereHofstrasse.colliders, ...talstrasse.colliders, ...foehrenweg.colliders, ...mattastrasse.colliders, ...schwarzhornweg.colliders, ...bedraweg.colliders, ...mattawaldstrasse.colliders, ...daehlenwaldstrasse.colliders, ...strelaalpstrasse.colliders, ...oberhoefji.colliders, ...bueelweg.colliders, ...clavadeleralp.colliders, ...inDenBueelen.colliders, ...dischmaweg.colliders, ...staflerstrasse.colliders, ...laerchenweg.colliders, ...lengmattastrasse.colliders, ...bordweg.colliders, ...gadenstattweg.colliders, ...bruechweg.colliders, ...eggaBodenstrasse.colliders, ...junkerbodenstrasse.colliders, ...baerentalerstrasse.colliders, ...hitzenbodenstrasse.colliders, ...chegelplatz.colliders, ...ortolfistrasse.colliders, ...chummastrasse.colliders, ...riedweg.colliders, ...spinerstrasse.colliders, ...leidbachalpstrasse.colliders, ...aussergasse.colliders, ...obergasse.colliders, ...filisur.colliders, ...schmitten.colliders, ...laret.colliders, ...wiesenHauptstrasse.colliders, ...chruezaweg.colliders, ...bodaweg.colliders, ...jenisberg.colliders, ...obererSchluochtweg.colliders, ...tschuggen.colliders, ...wiesnerAlpweg.colliders, ...flueelamederweg.colliders, ...oberalpstrasse.colliders, ...guferstrasse.colliders, ...kirchenstrasse.colliders, ...schmelzboden.colliders, ...hautweg.colliders, ...inneralpstrasse.colliders, ...stafelalp.colliders, ...sertigerstrasse.colliders, ...dischmaUnten.colliders, ...parsenn.colliders, ...dischmaOben.colliders, ...sertigDoerfli.colliders, ...chueealp.colliders, ...(world ? world.colliders() : []), ...(nearParts?.colliders() || [])])), ...liftColliders(parsennRooms.colliders)];
  // the garden and yard walls and the outdoor stairs as surveyed, where none of all these stands (js/survey-walls.js)
  const surveyWalls = skipped('walls') ? { prime: NOOP, update: NOOP } : streamSurveyWalls(scene, {
    solids: [...allColliders],
    onAdded: (objects, colliders) => { compact(objects); if (worldHooks.controllers) worldHooks.controllers.addColliders(colliders); else allColliders.push(...colliders); },
    onRemoved: (objects, colliders) => { worldHooks.controllers?.removeColliders(colliders); }
  });
  await surveyWalls.prime(WORLD.x, WORLD.z);

  await breathe();
  await loading.built('trees', msg('Planting the trees…', 'Die Bäume werden gepflanzt …'));
  const streetDetails = skipped('details')
    ? { footprints: [], signalIntersections: [], trees: [], knockablePosts: [], audioSignals: [], signalClock: { value: 0 }, update: null }
    : buildStreetDetails(scene);
  markInit('streetDetails');
  await breathe();
  const terrainStats = { rigid: 0, instances: 0, draped: 0, displaced: 0 };
  for (const root of scene.children.filter((o) => !flatWorld.has(o))) placeOnTerrain(root, terrainStats);
  markInit('terrain');
  await breathe();
  // Buildings turned along non-grid streets have oriented colliders whose world bounds reach past their lots: they stay
  // inside the property line anyway, so the road network (lanes & sidewalks) doesn't need them.
  // Elevated building sections that clear even a bus don't obstruct ground traffic.
  const trafficSystem = createTrafficSystem(scene, cityGrid.sidewalks, [
    ...cityGrid.footprints,
    ...streetDetails.footprints,
    ...allColliders.filter((c) => !c.obb && (c.minY ?? 0) - (c.baseY ?? 0) < 3.5)
  ], streetDetails.signalIntersections);
  if (skipped('traffic')) scene.remove(trafficSystem.group); // (?qset=skip:traffic: they drive unseen)
  markInit('traffic');
  await breathe();
  const trafficBodies = [...trams.bodies, ...rhb.bodies, ...vbd.bodies, ...levelCrossings.bodies]; // (+ the parked snow groomer, below)
  trafficSystem.setTramBodies(trafficBodies);
  trafficSystem.setGates(levelCrossings.gates || []); // (the people wait at the closed level crossings too)
  const highwayTraffic = createHighwayTraffic(scene, skipped('traffic') ? [] : cityGrid.highwayLanes);
  if (skipped('traffic')) scene.remove(highwayTraffic.group);
  const beforePaint = new Set(scene.children);
  if (world) { world.addBuilder(paintBuilder(trafficSystem.network)); await world.settle(); } // (cell by cell, draped within)
  else buildRoadPaint(scene, trafficSystem.network);
  for (const root of scene.children.filter((o) => !beforePaint.has(o))) placeOnTerrain(root, terrainStats);
  console.info('[terrain] laid on the relief:', JSON.stringify(terrainStats));
  markInit('roadPaint');
  // Swiss road signs (js/traffic-signs.js), clear of the painted crosswalks; their posts stop the player (not the AI
  // traffic, which got its obstacles above)
  const trafficSigns = skipped('signs') ? { colliders: [], knockablePosts: [], update: NOOP } : buildTrafficSigns(scene, { network: trafficSystem.network, night: lightingSystem.uNightFactor });
  allColliders.push(...trafficSigns.colliders);
  markInit('trafficSigns');
  await breathe();

  // 4. Initialize Third-Person Controllers (Person, Car, Cyclist, Helicopter, Snowcat, RhB) & Multi-Camera System
  const controllerManager = new ThirdPersonControllerManager(scene, allColliders);
  const skiBodies = createSkiBodies(controllerManager), hikersMind = []; // (what the winter hikers step aside for: the traffic too)
  bindParkedCars(controllerManager); // (a vehicle shoves the parked cars, js/loose-cars.js)
  // (nobody arrives inside a building; a landmark's floor plan stands in for the OSM footprints it `replaces`)
  const replaced = new Set((landmarkBuildings.interiors || []).flatMap((b) => b.replaces || []));
  controllerManager.setBuildingInteriors(liftColliders([...(cityBlocks.interiors || []).filter((b) => !replaced.has(b.id)), ...(landmarkBuildings.interiors || [])]));
  surround?.setBuildings(controllerManager.buildingInteriors);
  // (about the player, or about the camera where it has gone its own way)
  const mirrorsAt = () => { const p = controllerManager.getActiveEntity().position, c = cameraSystem.currentPos; return p.distanceToSquared(c) < 3600 ? p : c; };
  worldHooks.controllers = controllerManager; // (the cells built from now on hand their colliders over directly)
  if (!skipped('rhb')) controllerManager.setRailway(rhb); // the rhb mode drives one of the trains
  // The lifts one can ride (js/lift-rides.js)
  const lifts = createLiftRides({
    lines: liftLines({ loops: LIFT_CONTROLS, trams: TRAM_CONTROLS, funiculars: FUNICULAR_CONTROLS, nameOf: (id) => BERGBAHNEN.ropeways.find((r) => r.id === id)?.name }),
    ground: groundHeight
  });
  controllerManager.setLifts(lifts, createLiftFigure(lifts));
  // (whoever gets off a chair or a T-bar rides on down the run)
  bergbahnen.onLeave?.((id, who) => winterSports.fromLift?.(id, who));
  winterSports.setLiftTops?.([...LIFT_CONTROLS].filter(([, c]) => c.letGo && !c.tow?.quiet).map(([id, c]) => ({ id, x: c.letGo.x, z: c.letGo.z, open: () => c.running() && liftOpen(id) })));
  trafficBodies.push(controllerManager.snowcatTrafficBody); // the parked snow groomer is solid for the traffic
  // The cars that pull out of the bays along the streets and park in them (off: ?qset=skip:parkingTraffic)
  const parkingTraffic = skipped('parkingTraffic') ? null : createParkingTraffic({ traffic: trafficSystem, cm: controllerManager, trafficBodies });
  if (!skipped('winter')) buildParkedResurfacers(scene, controllerManager); // an ice resurfacer by the Seehof Seeli and one at the Eisstadion, in winter (js/missions-rink.js)
  controllerManager.setTrees(streetDetails.trees); // ... and the driven one stops at the trees
  streetDetails.trees = null; packTreeSites(); // (all have planted from them)
  // The lamp posts and sign posts stop the player, and go down under a vehicle at speed (controllers.js knockOverPost)
  controllerManager.setKnockablePosts([...streetDetails.knockablePosts, ...trafficSigns.knockablePosts, ...winterHikePosts]);
  controllerManager.entities.cargobike.mesh.visible = false; // the cargo bike is no longer offered in Davos
  // Reuse teleport placement so saved players return at rest, close to their last positions. A first visit (or a save
  // from an older version) starts by bike on the Talstrasse by the Seehof Seeli (controllers.js PLAYER_STARTS).
  let restored = false;
  try {
    const saved = SAVED_PLAYER;
    if (saved) {
      restored = true;
      for (const mode of Object.keys(controllerManager.entities)) {
        if (mode === 'rhb' || mode === 'lift' || mode === 'cargobike') continue; // the train is where the timetable has it
        const p = saved.entities?.[mode];
        if (!p || ![p.x, p.y, p.z, p.heading].every(Number.isFinite)) continue;
        controllerManager.setMode(mode);
        // (a helicopter saved on the Spital's pad while that was still at 4.75 m: down onto the deck, not in the air over it)
        const onOldPad = mode === 'helicopter' && Math.hypot(p.x - HELIPAD.x, p.z - HELIPAD.z) < HELIPAD.radius && Math.abs(p.y - 5) < 0.1;
        controllerManager.teleportActiveTo(p.x, p.z, p.heading, onOldPad ? HELIPAD.y + 0.25 : p.y);
      }
      controllerManager.setMode(Object.hasOwn(controllerManager.entities, saved.activeMode) && saved.activeMode !== 'cargobike' ? saved.activeMode : 'cyclist');
    }
  } catch { /* Missing or unavailable storage does not prevent playing. */ }
  if (!restored) {
    // (every player waiting at its start is set down on the relief, not left at its built height; the helicopter keeps
    // its height over the ground)
    for (const mode of ['car', 'person', 'cyclist', 'snowcat', 'helicopter']) {
      const ent = controllerManager.entities[mode];
      if (!ent) continue;
      controllerManager.setMode(mode);
      controllerManager.teleportActiveTo(ent.position.x, ent.position.z, ent.heading, mode === 'helicopter' ? ent.position.y : null);
    }
    controllerManager.setMode('cyclist');
  }

  function savePlayerState() {
    try {
      // (on a lift: on foot at the station where the player got on, js/gta.js boardLift)
      // (out on the lake: on the jetty next to it, js/lake-sport.js)
      const ashore = controllerManager.snowGear?.ashore;
      const entities = Object.fromEntries(Object.entries(controllerManager.entities).filter(([mode]) => mode !== 'lift').map(([mode, entity]) => [mode, mode === 'person' && ashore ? { ...ashore, heading: entity.heading } : {
        x: entity.position.x, y: entity.position.y, z: entity.position.z, heading: entity.heading
      }]));
      localStorage.setItem(KEYS.playerState, JSON.stringify({ version: SAVE_VERSION, activeMode: controllerManager.activeMode === 'lift' ? 'person' : controllerManager.activeMode, entities }));
    } catch { /* Storage may be disabled or full. */ }
  }

  const cameraSystem = new CameraSystem(renderer.domElement, controllerManager);
  bindHudSize(); // (js/hud-size.js: the classes of a phone's layout)
  const touchControls = new TouchControls(controllerManager, { actions });
  touchControls.onAvailabilityChange = dressTexts({ actions, controllerManager, setTextDress, getLanguage, translate: t }); // (the buttons' names for the keys')
  // On foot behind the chase camera the touch stick points where to walk on the screen (js/controllers.js
  // _cameraSteered): the camera's view is the figure's heading and the orbit around it; turning the view against the
  // figure also keeps the camera from swinging back behind it meanwhile (js/cameras.js orbitHold)
  controllerManager.onPedalChange = () => actions.notify(); // (the brake pedal's label: "Reverse" while the vehicle stands)
  controllerManager.cameraFrame = {
    active: () => cameraSystem.activePresetId === 'chase',
    yaw: () => controllerManager.getActiveEntity().heading + cameraSystem.orbitYawOffset,
    turn: (d) => {
      const yaw = cameraSystem.orbitYawOffset + d;
      cameraSystem.orbitYawOffset = yaw - Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; // (kept within half a turn: the missions aim by it)
      cameraSystem.orbitHold = 1; // (no easing back behind the figure meanwhile, and for a second after)
    }
  };
  const soundButton = document.getElementById('btn-sound');
  const audioSystem = new CityAudioSystem({ controllerManager, trafficSystem, highwayTraffic, streetDetails }, {
    onStateChange: updateSoundButton
  });
  thunder = (strike) => audioSystem.thunder(strike);
  // (which steps one hears: by what is mapped there, in winter snow beside the roads; indoors, on ice and below ground the computed ones)
  audioSystem.groundAt = (x, z, y) => {
    if (Math.abs(y - surfaceHeight(x, z, y)) > 1.2 || controllerManager.insideBuilding(x, z, y)) return null;
    const under = surfaceAt(x, z), way = deckWay(x, z);
    if (under === 'ice') return null;
    if (way && !isWinter() && (way === 'planks' || bridgeLook(way).type === 'timber')) return 'wood';
    return under === 'road' ? 'asphalt' : isWinter() ? 'snow' : under;
  };
  audioSystem.surroundings = createSoundscape({
    ground: groundHeight, winter: isWinter, minute: () => gameClock.minute, rain: () => audioSystem.weather.rain,
    event: () => eventWorld?.part?.live?.set
  });
  audioSystem.clocks = new ChurchClocks(audioSystem, { minute: () => gameClock.minute, ground: groundHeight });
  audioSystem.pastures = () => grazing(isWinter(), gameClock.minute);
  const soundState = document.getElementById('sound-state');
  function updateSoundButton() {
    if (!soundButton) return;
    soundButton.disabled = !audioSystem.supported;
    soundButton.setAttribute('aria-pressed', String(audioSystem.enabled));
    soundButton.setAttribute('aria-label', audioSystem.enabled ? 'Mute sound' : 'Enable sound');
    soundButton.title = audioSystem.supported ? `${audioSystem.enabled ? 'Mute' : 'Enable'} sound [N]` : 'Web Audio is unavailable';
    soundButton.querySelector('use').setAttribute('href', audioSystem.enabled ? '#i-sound' : '#i-sound-off');
    if (soundState) setLocalizedText(soundState, !audioSystem.supported ? 'Unavailable' : audioSystem.enabled ? 'On' : 'Off');
  }
  soundButton?.addEventListener('click', () => audioSystem.setEnabled(!audioSystem.enabled));
  updateSoundButton();
  // pagehide also covers navigation away on mobile; preserve the context across back-forward cache restores.
  window.addEventListener('pagehide', (event) => {
    savePlayerState();
    gameClock.save();
    if (!event.persisted) audioSystem.dispose();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePlayerState(); });
  markInit('controllers');

  // Island-wide static geometry: chunk & distance-cull the small props, shadow stand-ins for the big casters
  // (scene-culling.js)
  const cullingRoots = ['TownGround', 'TownBlocks', 'StreetDetails', 'Landmarks']
    .map((name) => scene.getObjectByName(name))
    .filter(Boolean);
  // (no shadow stand-ins without the shadow maps: the mobile profile)
  setupSceneCulling(scene, cullingRoots, QUALITY.shadows ? lightingSystem.sunLight.shadow : null);

  // The static scenery whose vertex and index arrays nothing reads after the upload (collisions, height queries and the
  // map use their own data): js/gpu-memory.js releases them once drawn. Not the trees (their instance buffers are
  // repacked), the moving vehicles, the signs (rebuilt by shops.refine) or the rail crossings (lamp attributes); the
  // buildings once the shop signs have been moved onto their facades (a raycast).
  const STATIC_ROOTS = new Set(['TownGround', 'StreetDetails', 'surroundings', 'Ski pistes', 'Loipen', 'WinterHikes', 'Golf Club Davos',
    'Streams', 'Parking', 'DavosTrains', 'Bergbahnen', 'ShadowProxy', 'RoadMarkings', 'WorldCells', 'WinterSnow', 'VectorGround', 'VectorGroundMarkings', 'Survey walls', 'Street walls']);
  compact(scene.children.filter((o) => STATIC_ROOTS.has(o.name)));
  STATIC_ROOTS.add('ResidentialShells');
  STATIC_ROOTS.add('ResidentialDetails');
  STATIC_ROOTS.add('StreamedLandmarks');
  if (compacted.geometries) console.info(`[gpu-memory] ${compacted.geometries} geometries ${QUALITY.flatDraws ? 'with byte normals' : 'compacted'}: ${Math.round(compacted.before / 1048576)} MB -> ${Math.round(compacted.after / 1048576)} MB`);
  let releasedMB = 0;
  // The deferred scenery (see buildLater), once the town is on screen
  const buildDeferred = async () => {
    const next = deferred.findIndex((j) => !j.wanted || j.wanted()), [job] = next < 0 ? [] : deferred.splice(next, 1);
    if (!job) { if (deferred.length) setTimeout(buildDeferred, 2000); return; }
    if (scenery) await scenery.wait();
    boot.checkpoint(job.name);
    try {
      const root = await job.build();
      finishLateScenery([root]);
    } catch (error) {
      console.warn('[deferred]', error);
    }
    if (tidying) await tidyMemory(); // (its build's garbage)
    setTimeout(buildDeferred, 1500);
  };
  const releaseStatic = () => {
    if (QUALITY.releaseCpu === false) return; // (?qset=releaseCpu:false keeps every CPU copy)
    const roots = scene.children.filter((o) => STATIC_ROOTS.has(o.name) || staticBuildings.has(o) || (buildingsSettled && o === swissStream?.group));
    const bytes = releaseUploadedGeometry(renderer, roots, {
      skip: (o) => o.name === 'Trees'
    });
    releasedMB += bytes / 1048576;
  };

  // Initialize static world matrices once, including the chunks and shadow proxies created above.
  // Crowd, tree and building-detail animation changes instance/pose buffers, not Object3D transforms.
  const dynamicRoots = [
    trafficSystem.group,
    highwayTraffic.group,
    vbd.group, // the buses move as whole objects
    levelCrossings.group, // the booms turn
    scene.getObjectByName('StreetClusteredLights'),
    ...Object.values(controllerManager.entities).map((entity) => entity.mesh),
    controllerManager.entities.rhb?.lamps, // (the headlamps at the train's nose)
    controllerManager.entities.cyclist.helmet,
    controllerManager.entities.cargobike.helmet
  ].filter(Boolean);
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  // What stands still is recorded once and replayed (js/static-draws.js): most of a frame's draws cost no JavaScript then
  const RECORDED_ROOTS = new Set(['TownGround', 'TownBlocks', 'StreetDetails', 'ShadowProxy', 'ResidentialDetails', 'ResidentialShells',
    'swissbuildings3d', 'LandmarkBuildings', 'DetailHouses', 'Pfadiheim', 'Landwasser and RhB tunnels', 'HikingSignposts', 'AirObstacles', 'RoadMarkings',
    'Street walls', 'Survey walls', 'VectorGround', 'VectorGroundMarkings', 'Golf Club Davos', 'Streams', 'Parking', 'DavosTrains', 'Bergbahnen', 'surroundings',
    'FlowTrail', 'Avalanche barriers', 'St. Johann', 'TrafficSigns', 'RhB overhead', 'WorldCells']);
  leanWalk(renderer);
  const staticDraws = QUALITY.staticDraws && renderer.backend.isWebGPUBackend
    ? recordStaticDraws(renderer, scene, { isStaticRoot: (o) => RECORDED_ROOTS.has(o.name) || bespokeBuildings.has(o), horizon: createHorizon(TERRAIN) }) : null;
  const relief = !staticDraws && QUALITY.reliefCulling ? hideBehindRelief(createHorizon(TERRAIN)) : null;
  if (staticDraws || relief) {
    // (drawn the usual way, but left out too where a mountain hides them: the terrain, the meadows' and water's clear
    // surfaces, the brooks, the ranges around, the lifts' stations; where nothing is recorded all the rest that stands
    // still from the start as well)
    const box = new THREE.Box3();
    const names = new Set(['TownGround', 'Streams', 'surroundings', 'Bergbahnen']);
    if (relief) for (const name of ['TownBlocks', 'ResidentialShells', 'Street walls', 'StreetDetails', 'AirObstacles', 'HikingSignposts', 'Landwasser and RhB tunnels', 'LandmarkBuildings', 'Subways', 'RhB overhead']) names.add(name);
    const still = relief ? /^Lift (terminals|pylons)$/ : /^Lift terminals$/;
    watchRelief = (root) => {
      if (!names.has(root?.name)) return;
      root.traverse((o) => {
        if (!o.isMesh || (root.name === 'Bergbahnen' && !still.test(o.name)) || !o.frustumCulled || o.material.positionNode) return;
        // (instances: only those that never move, and not the forest, which repacks its own)
        if (o.isInstancedMesh && (!relief || o.userData.dynamic || o.instanceMatrix.usage === THREE.DynamicDrawUsage || o.parent?.parent?.name === 'Trees')) return;
        const own = o.isInstancedMesh ? o : o.geometry;
        if (!own.boundingBox) own.computeBoundingBox();
        o.updateWorldMatrix(true, false);
        box.copy(own.boundingBox).applyMatrix4(o.matrixWorld);
        if (Number.isFinite(box.min.x + box.max.y)) (staticDraws || relief).watch(o, box.clone());
      });
    };
    for (const root of scene.children) watchRelief(root);
    if (relief) landmarks?.hideBehind(relief);
  }
  markInit('culling');
  await breathe();

  // On WebGPU, small InstancedMeshes (<= 1000 instances) keep their matrices in uniform buffers that three.js
  // re-uploads on every draw of every pass (~2.5 MB/frame with the shadow cascades, stalling the GPU queue).
  // Storage attributes only upload when needed; WebGL2 needs ordinary instanced attributes for correct transforms.
  if (renderer.backend.isWebGPUBackend) {
    scene.traverse((object) => {
      if (object.isInstancedMesh) {
        // (what moves its instances says so by its buffer's usage: never recorded, js/static-draws.js)
        if (object.instanceMatrix.usage === THREE.DynamicDrawUsage) object.userData.dynamic = true;
        object.instanceMatrix = new THREE.StorageInstancedBufferAttribute(object.instanceMatrix.array, 16);
      }
    });
  }

  // 5. TSL RenderPipeline with Half-Res Screen Space Reflections (SSRNode), Bloom & Filmic Toning
  //    Fade out distant and matte surfaces so SSR spends its rays on visible glossy reflections.
  const scenePass = pass(scene, cameraSystem.camera);
  // The multisampled colour attachments (output, normal, metalRough) only need resolving, never storing: discarding
  // them spares the GPU writing 3 x 4 samples per pixel to memory every frame (transient, memoryless attachments where
  // the browser supports them). The multisampled depth stays stored: SSR reads it.
  scenePass.renderTarget.storeMultisampledColorBuffer = false;
  const ssrFade = smoothstep(360.0, 180.0, positionView.z.negate());
  const maxSSRRoughness = 0.75;
  // (the mobile profile, js/quality.js, does without the reflections: no normal and material targets, no SSR passes)
  const sceneMRT = QUALITY.ssr ? mrt({
    output: output,
    normal: normalView,
    metalRough: vec2(roughness.lessThan(maxSSRRoughness).select(metalness.mul(ssrFade), 0), roughness)
  }) : null;
  if (sceneMRT) {
    sceneMRT.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending));
    sceneMRT.setBlendMode('metalRough', new THREE.BlendMode(THREE.MaterialBlending));
    scenePass.setMRT(sceneMRT);
  }

  const scenePassColor = scenePass.getTextureNode('output');
  let reflections = vec3(0), occlusion = null;
  if (QUALITY.ssr) {
    const scenePassDepth = scenePass.getTextureNode('depth');
    const scenePassNormal = scenePass.getTextureNode('normal');
    const scenePassMetalRough = scenePass.getTextureNode('metalRough');

    if (QUALITY.ao) occlusion = createAmbientOcclusion({ depth: scenePassDepth, normal: scenePassNormal, camera: cameraSystem.camera });

    const ssrPass = ssr(scenePassColor, scenePassDepth, scenePassNormal, {
      metalnessNode: scenePassMetalRough.r,
      roughnessNode: scenePassMetalRough.g,
      camera: cameraSystem.camera
    });
    ssrPass.resolutionScale = QUALITY.ssrScale;
    ssrPass.blurQuality = 1;
    ssrPass.maxDistance.value = 42;
    ssrPass.thickness.value = 0.85;
    // Fewer coarse steps, then refine detected hits to keep reflection edges precise.
    ssrPass.quality.value = QUALITY.ssrQuality;
    ssrPass.binaryRefine = true;
    ssrPass.intensity.value = 0.50;
    ssrPass.screenEdgeFadeBlack = true;

    // Roughness mip blur must not spread reflections back onto matte or nonreflective surfaces.
    const reflectionMask = scenePassMetalRough.r.greaterThan(0).select(smoothstep(maxSSRRoughness, 0.55, scenePassMetalRough.g), 0);
    reflections = ssrPass.mul(reflectionMask);
  }
  // (?qset=skip:postfx: no bloom, colour grade or tone mapping; the scene straight to the screen)
  const colorGrade = skipped('postfx') ? { applyLook: NOOP } : createPostProcessing(renderer, scenePassColor, reflections, occlusion);
  const renderPipeline = skipped('postfx')
    ? { render: () => renderer.render(scene, cameraSystem.camera) }
    : new THREE.RenderPipeline(renderer, colorGrade.outputNode);

  // 6. Wire UI Controls (Strictly using safe DOM APIs: textContent, classList, addEventListener)
  const cameraButtons = document.querySelectorAll('[data-camera]');
  const teleportButtons = document.querySelectorAll('[data-teleport]');
  const hudToggleBtn = document.getElementById('btn-toggle-hud');

  const elFps = document.getElementById('hud-fps');
  const elMode = document.getElementById('hud-active-mode');
  const elCamera = document.getElementById('hud-active-camera');
  const elSpeed = document.getElementById('hud-speed');
  const elSpeedMeter = document.getElementById('hud-speed-meter');
  const elCondition = document.getElementById('hud-condition');
  const elAltitude = document.getElementById('hud-altitude');
  const elLocation = document.getElementById('hud-location');
  const elControlsHint = document.getElementById('hud-controls-hint');
  let gta = null; // (getting in and out, js/gta.js: built with the UI below)
  const gamepadControls = new GamepadControls(controllerManager, cameraSystem, {
    actions, // (getting in and out, the wing, the vehicles' extras: the register's gamepad slots)
    onCycleCamera: cycleCamera,
    onToggleMap: () => mapSystem.toggleFullMap(!mapSystem.isFullMapOpen),
    onCloseMap: () => mapSystem.toggleFullMap(false)
  });
  // A VR headset (js/quality.js profile 'quest', js/xr.js): the rig at the player's eyes, the controllers as one pad
  let xrPadControls = null;
  const xr = QUALITY.xr ? (await import('./xr.js')).createXR({
    renderer, scene, cameraSystem, controllerManager, actions, colorGrade,
    missionActive: () => !!missions.active, // (the ray aims into the world for a mission: js/xr-dom.js)
    onPresenting: (on) => {
      if (on) mapSystem.toggleFullMap(false);
      // (no touch screen in a headset: the missions take the keyboard's and the mouse's ways, js/xr-dom.js plays them)
      touchControls.setEnabled(!on);
      if (on) document.body.classList.remove('touch-enabled');
      else touchControls.updateAvailability();
      gamepadControls.reset();
      xrPadControls?.reset();
    }
  }) : null;
  if (xr) {
    cameraSystem.xr = xr;
    xrPadControls = new GamepadControls(controllerManager, xr.padCamera, { actions, padSource: xr.pad });
  }

  // The key bar at the bottom and the touch buttons come from the register of actions (js/actions.js): each mode's
  // movement as hints, the vehicles' extras as actions (the keyboard: bindKeyboard below). The GTA mode (js/gta.js)
  // and the free flight (js/paraglide-free.js) add their layers, the missions theirs (js/missions.js run.actions).
  const modeNow = () => controllerManager.activeMode;
  const hint = (kbd, label, when) => ({ kind: 'hint', kbd, label, when });
  actions.layer('movement', movementActions(controllerManager)); // (js/game-actions.js)
  // The radio (js/car-radio.js): on from the start in the car, the groomer, the Rega helicopter, on the bike and under
  // the free paraglider (no mode of its own). No keys: the station shows in the speed cluster (js/hud-radio.js)
  let glidingNow = () => false; // (the free flight is built further down)
  const radio = new CarRadio({ audio: audioSystem, mode: modeNow, also: () => glidingNow(), onChange: () => actions.notify() }); // (→ renderRadio below, and the touch button)
  const renderRadio = bindRadioBadge(document.getElementById('hud-radio'), radio);
  actions.subscribe(renderRadio); // (the mode changed, the wing came out)
  actions.layer('vehicle', vehicleActions({ controllerManager, actions, radio, honk: (on) => { if (on && mapSystem.isFullMapOpen) return false; audioSystem.honk(controllerManager.getActiveEntity(), on); } }));

  // The key bar at the bottom (js/hud-keybar.js)
  const renderHints = bindKeyBar(elControlsHint, actions);

  // A mission's own vehicle in the cluster at the bottom right (js/missions.js run.vehiclePanel): its name, its speed
  // (m/s; false: no speed shown), the speed meter's full scale (km/h), where it is (the altitude and the street), and
  // camera: false when the mission holds the camera itself (the camera switch hidden, V cycles nothing). null: the mode's.
  // It holds in its mission's mode only (out of it, e.g. in a car after an abort, the cluster is the mode's again)
  const elCameraSwitch = document.getElementById('camera-switch');
  const elGaugeSpeed = [document.querySelector('#hud-cluster .gauge-speed'), document.querySelector('#hud-cluster .gauge-meter')];
  let vehiclePanelSpec = null;
  const vehiclePanelNow = () => (vehiclePanelSpec && (!vehiclePanelSpec.mode || vehiclePanelSpec.mode === controllerManager.activeMode) ? vehiclePanelSpec : null);
  let modeLabel = '';
  function renderVehiclePanel() {
    const vp = vehiclePanelNow();
    modeLabel = vp?.label || controllerManager.getActiveEntity().label;
    if (elMode) elMode.textContent = modeLabel;
    if (elCameraSwitch) elCameraSwitch.style.display = vp?.camera === false ? 'none' : '';
    for (const node of elGaugeSpeed) if (node) node.style.display = vp?.speed === false ? 'none' : '';
  }
  function setVehiclePanel(spec) {
    vehiclePanelSpec = spec || null;
    renderVehiclePanel();
  }

  // The way of travel: the missions put the player into their vehicle, the game gets in and out (js/gta.js)
  function selectMode(mode) {
    controllerManager.setMode(mode);
    mode = controllerManager.activeMode; // (the rhb mode needs a train on the map to take over)
    touchControls.setMode(controllerManager.activeMode);
    gamepadControls.reset();
    document.body.dataset.mode = mode;
    renderVehiclePanel(); // (the mode's name, or a mission's own vehicle)
    actions.notify(); // (the key bar and the touch buttons follow the mode)

    // If currently on a held view (a shared link's), switch to 3rd-Person Chase so user sees their selected character/vehicle
    const currentCam = cameraSystem.getActivePreset();
    if (currentCam.category !== 'follow') {
      selectCamera('chase', false);
    }
  }

  function selectCamera(camId, snap = false) {
    cameraSystem.setCameraPreset(camId, snap);
    // (the bird's-eye view: the touch stick and the gamepad's left stick point where to go, js/controllers.js)
    controllerManager.setDirectionalSteering(cameraSystem.activePresetId === 'topdown');
    cameraButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-camera') === camId);
    });
    const preset = cameraSystem.getActivePreset();
    if (elCamera) elCamera.textContent = preset.name;
  }

  // Steps through CAMERA_PRESETS (V / Shift+V, and the arrows either side of the camera name)
  function cycleCamera(step) {
    if (vehiclePanelNow()?.camera === false) return;
    // (the cameras that follow the player; from a held view, a shared link's, the first step is the chase camera)
    const list = CAMERA_PRESETS.filter((p) => p.category === 'follow'), n = list.length;
    const idx = list.findIndex((p) => p.id === cameraSystem.activePresetId);
    selectCamera(idx < 0 ? 'chase' : list[(idx + step + n) % n].id, true);
  }

  // What stands in the town only during an event (js/event-world.js, js/event-sets.js)
  const eventWorld = createEventWorld({
    scene, sets: EVENT_SETS, roads: DAVOS_DATA.roads, controllers: controllerManager, traffic: trafficSystem, vbd, signs: trafficSigns, finish: finishLateScenery
  });

  // The game's clock (js/game-clock.js) drives the light and the season: a tick every frame costs nothing, what it says
  // is applied every few seconds (uniforms only, nothing recompiles; where the light comes from follows every frame, turnSky) and
  // at once when the time jumps. `force`: the environment map too.
  const LIGHT_STEP = 3; // real seconds
  const daySample = createSample();
  let lightStepIn = 0;
  function applyClock(force = false) {
    lightStepIn = LIGHT_STEP;
    const w = gameClock.winterBlend;
    // The scenery only winter has (the mobile profile builds it the first time, js/quality.js lazyWinter): that takes a
    // moment, which a midnight the clock simply reached spends behind the fast-forward's veil; a jump is behind it anyway
    // The set of the event that begins or is over (js/event-world.js), the same way
    if (eventWorld.due(gameClock.total)) {
      if (force) eventWorld.apply(gameClock.total);
      else fastForward.behindVeil(() => eventWorld.apply(gameClock.total), dayLine(gameClock.total));
    }
    if (gameClock.isWinter && !isWinter() && !force && winterSceneryPending()) fastForward.behindVeil(() => setSeason(true), 'Snow is falling …');
    else setSeason(gameClock.isWinter);
    setWinterBlend(w);
    setLakeLevel(levelAt(gameClock.total), w > 0.6); // (the Davosersee drawn down over the winter, js/davos-lake.js)
    lakeView?.update();
    weatherNow = weather.at(gameClock.total);
    snowfall.setAmount?.(weatherNow.snow);
    life.climate = climateOf({ winter: gameClock.isWinter, minute: gameClock.minute, weather: weatherNow }, life.climate); // (what the passers-by have on)
    snowfall.setWind?.(weatherNow.wind);
    rainfall.setAmount?.(weatherNow.rain);
    rainfall.setWind?.(weatherNow.wind);
    lightning.setStorm(weatherNow.storm);
    audioSystem.setWeather(weatherNow.rain, weatherNow.wind);
    sampleDay(gameClock.minute, w, daySample);
    bergbahnen.setSkiers?.(skiersOut(gameClock.minute, w), force); // (who rides up on the chairs)
    lightingSystem.applySample(daySample, w, force, weatherNow);
    colorGrade.applyLook(daySample, weatherNow);
    if (force) staticDraws?.refreshAll();
    if (!skipped('winter')) groomMap.setWearHours(wearHoursAt(gameClock.minute));
  }
  // (the debug switches: __slopdavos.time(id), ?time=: that time of day, held there; time('run') lets it go on)
  function selectTime(timeId) {
    const minute = presetMinute(timeId, gameClock.winterBlend);
    if (!Number.isFinite(minute)) return;
    gameClock.setMinute(minute);
    gameClock.freeze(true);
    applyClock(true);
  }
  // The time and the day in the HUD (only touched when they change)
  const elClockTime = document.getElementById('hud-clock-time');
  const elClockDay = document.getElementById('hud-clock-day');
  let clockText = '', clockDayKey = '';
  function renderClock() {
    const text = gameClock.text;
    if (text !== clockText && elClockTime) { clockText = text; elClockTime.textContent = text; }
    const event = eventAt(gameClock.total); // (js/calendar.js: named in place of the season)
    const key = `${gameClock.day}${gameClock.isWinter ? 'w' : 's'}${event?.id ?? ''}${weatherNow.id}`;
    if (key !== clockDayKey && elClockDay) {
      clockDayKey = key;
      setLocalizedText(elClockDay, msg('{day|t} · {weather|t}', '{day|t} · {weather|t}', { day: dayLine(gameClock.total), weather: weatherText(weatherNow.id) }));
    }
  }

  // The toolbar's popovers and dialogs (js/hud-dialogs.js)
  const closePopovers = setupPopovers();
  setupCompactMenu({ closePopovers });
  setupFigureMenu({ controllerManager, renderer, closePopovers });
  setupCredits({ closePopovers });
  blurClickedButtons();

  cameraButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCamera(btn.getAttribute('data-camera'), true);
      closePopovers();
    });
  });

  const camPrevBtn = document.getElementById('cam-prev');
  const camNextBtn = document.getElementById('cam-next');
  if (camPrevBtn) camPrevBtn.addEventListener('click', () => cycleCamera(-1));
  if (camNextBtn) camNextBtn.addEventListener('click', () => cycleCamera(1));

  // Where you are: the place's name over its street corner (js/hud-location.js)
  const renderLocation = createLocationSign(elLocation, { roads: ROADS.map((r) => r.name), places: TOWN_LANDMARKS.map((l) => l.name) });

  function teleportTo(x, z, heading = Math.PI) {
    if (controllerManager.activeMode === 'lift') selectMode('person'); // (off the lift: the chair goes on without)
    const destination = controllerManager.teleportActiveTo(x, z, heading);
    touchControls.reset();
    gamepadControls.reset();
    cameraSystem.resetForTeleport();
    selectCamera('chase', true);
    mapSystem.waypoint = {
      x: destination.x,
      z: destination.z,
      name: getLocationLabel(destination.x, destination.z)
    };
    return destination;
  }
  // A teleport (map, menu) beyond the town built in detail (the mobile profile, QUALITY.worldRadius): the player is
  // saved at the destination and the page reloads, building the town around it instead
  function userTeleport(x, z, heading) {
    const destination = teleportTo(x, z, heading);
    if (!inWorld(destination.x, destination.z, -250)) {
      savePlayerState();
      const status = document.getElementById('loading-status');
      if (status) status.textContent = 'Moving the town…';
      document.getElementById('loading-overlay')?.classList.remove('hidden', 'is-gone');
      leavePage();
      setTimeout(loadAgain, 50);
    }
    return destination;
  }

  const mapSystem = new MapSystem({
    controllerManager,
    cameraSystem,
    trafficSystem,
    allBlocks: cityBlocks.allBlocks,
    onToggle: (open) => {
      if (!open) releaseMapLayers(); // (the closed map's cached layers: screen-sized canvases, js/map-layer-cache.js)
      controllerManager.resetInput();
      touchControls.setEnabled(!open);
      gamepadControls.setEnabled(!open);
      const mapHint = document.getElementById('fullmap-hover-info');
      if (open && touchControls.available && mapHint) {
        mapHint.textContent = 'Tap to teleport · Drag to pan · Pinch to zoom';
      }
    },
    onTeleport: (x, z, heading) => userTeleport(x, z, heading)
  });

  teleportButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-teleport');
      const loc = TELEPORT_LOCATIONS[key];
      if (loc) {
        userTeleport(loc.x, loc.z, loc.heading);
      }
      closePopovers();
    });
  });

  const openMapBtn = document.getElementById('btn-open-map');
  mapSystem.fullPixelRatio = QUALITY.mapPixelRatio; // (smaller canvases on a phone)
  mapSystem.fullRedrawEvery = QUALITY.mapRedrawMs; // (and the open map drawn only a few times a second)
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) mapSystem.fullCoverAfter = 0; // (no fade there)
  // The map's names (swissNAMES3D) over the routes (the hiking network, SchweizMobil, the SAC's ski and snowshoe tours;
  // their data is fetched now, apart from the start), the signposts at the trails' junctions, the summits' names
  (mapSystem.overlays ||= []).unshift(namesOverlay());
  (mapSystem.overlays ||= []).push(eventOverlay(eventWorld, EVENT_SETS, ({ event, phase }) => t(phase === 'on' ? eventName(event) : msg('{event|t} (building site)', '{event|t} (Baustelle)', { event: eventName(event) }))));
  if (!skipped('signs')) buildTourRoutes(scene, mapSystem, controllerManager, { posts: QUALITY.extras }).catch((e) => console.warn('[tour-routes]', e));
  const summitLabels = QUALITY.summitNames && !skipped('details') ? createSummitLabels() : null;
  if (openMapBtn) openMapBtn.addEventListener('click', () => mapSystem.toggleFullMap(true));

  if (hudToggleBtn) {
    hudToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('hud-minimized');
      const isMin = document.body.classList.contains('hud-minimized');
      hudToggleBtn.setAttribute('aria-pressed', String(isMin));
      hudToggleBtn.setAttribute('aria-label', isMin ? 'Show HUD' : 'Hide HUD');
      hudToggleBtn.title = isMin ? 'Show the HUD [H]' : 'Clean view: hide the HUD [H]';
      if (isMin) closePopovers();
    });
    // (the same from the menu; the toolbar's button is the one left in the clean view, to come back)
    document.getElementById('btn-hud-menu')?.addEventListener('click', () => hudToggleBtn.click());
  }
  // (?stats=1: the renderer and the frame rate under the brand)
  if (/[?&]stats=(1|true)\b/.test(location.search)) document.body.classList.add('show-stats');

  // Global keyboard shortcuts for cameras (V / O / 7) and the HUD (H)
  window.addEventListener('keydown', (e) => {
    if (isTypingInField(e)) return;
    switch (e.code) {
      case 'Digit7':
        selectCamera('pov', true);
        break;
      case 'KeyV':
        cycleCamera(e.shiftKey ? -1 : 1);
        break;
      case 'KeyO': // the bird's-eye view (GTA2 style) and back to the chase camera
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) selectCamera(cameraSystem.activePresetId === 'topdown' ? 'chase' : 'topdown', true);
        break;
      case 'KeyH':
        if (hudToggleBtn) hudToggleBtn.click();
        break;
      case 'KeyN':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) audioSystem.setEnabled(!audioSystem.enabled);
        break;
      case 'KeyI': // (debug: the spot and the view to the clipboard, as a link that opens it again: ?at=…&view=…)
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) copyView();
        break;
    }
  });

  // I: where the player stands and where the camera looks, as one line and a link (?at=x,z,heading&view=camera,target
  // &time=&summer|winter&weather=), to report an oddity in the town; the link puts the player there and holds the camera
  function viewLink() {
    const cam = cameraSystem.camera, ent = controllerManager.getActiveEntity();
    const dir = cam.getWorldDirection(new THREE.Vector3()), look = cam.position.clone().addScaledVector(dir, 30);
    const f = (v) => v.toFixed(1), m = gameClock.minute | 0;
    const time = `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const q = [
      `at=${f(ent.position.x)},${f(ent.position.z)},${ent.heading.toFixed(2)}`,
      `view=${[cam.position.x, cam.position.y, cam.position.z, look.x, look.y, look.z].map(f).join(',')}`,
      `time=${time}`, gameClock.isWinter ? 'winter' : 'summer', `weather=${weatherNow.id}`
    ].join('&');
    const url = `${location.origin}${location.pathname}?${q}`;
    return { url, line: `[view] ${getLocationLabel(ent.position.x, ent.position.z)} · ${controllerManager.activeMode} · ${url}` };
  }
  function copyView() {
    const { url, line } = viewLink();
    console.log(line);
    // (refused where the page has no focus or no permission: the old way round, through a selection; and say so if neither works,
    // or an older spot is pasted in its place)
    const byHand = () => {
      const t = document.createElement('textarea');
      t.value = line; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* not allowed either */ }
      t.remove();
      return ok;
    };
    (navigator.clipboard ? navigator.clipboard.writeText(line).then(() => true, byHand) : Promise.resolve(byHand()))
      .then((ok) => { note.textContent = ok ? 'View copied' : 'Copy refused by the browser: the link is in the address bar'; });
    history.replaceState(history.state, '', url.slice(location.origin.length));
    let note = document.getElementById('view-copied');
    if (!note) {
      note = document.createElement('div');
      note.id = 'view-copied';
      note.style.cssText = 'position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:9999;padding:6px 12px;border-radius:8px;background:rgba(0,0,0,.75);color:#fff;font:13px system-ui;pointer-events:none';
      document.body.append(note);
    }
    note.textContent = '…';
    note.style.opacity = '1';
    clearTimeout(copyView.t);
    copyView.t = setTimeout(() => { note.style.opacity = '0'; }, 1800);
  }
  // (?at=x,z,heading and ?view=px,py,pz,tx,ty,tz: once the town stands, the player there and the camera held on the view)
  function applyViewLink() {
    const q = new URLSearchParams(location.search), num = (s) => (s || '').split(',').map(Number);
    const at = num(q.get('at')), view = num(q.get('view'));
    if (at.length >= 2 && at.every(Number.isFinite)) teleportTo(at[0], at[1], at[2] ?? Math.PI);
    if (view.length === 6 && view.every(Number.isFinite)) {
      cameraSystem.fixedPos = new THREE.Vector3(view[0], view[1], view[2]);
      cameraSystem.fixedLook = new THREE.Vector3(view[3], view[4], view[5]);
      selectCamera('fixed', true);
    }
  }

  window.addEventListener('resize', () => {
    cameraSystem.onResize(window.innerWidth, window.innerHeight);
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (mapSystem.isFullMapOpen) {
      mapSystem.resizeFullCanvas();
      mapSystem.renderFullMap();
    }
  });

  // Initialize the UI and chase camera around the restored player, or the default VW T3 on a first visit.
  selectMode(controllerManager.activeMode);
  selectCamera('chase', true);
  applyClock(true);
  renderClock();
  const fastForward = buildFastForward({
    clock: gameClock, apply: applyClock, closePopovers,
    button: document.getElementById('btn-fastforward'), popover: document.getElementById('ff-popover')
  });
  // A mission: the clock stands still at its time, in its season's look and its weather (def.weather, else clear, as the
  // missions were made); afterwards it goes on from there
  const holdClock = (def, night) => {
    gameClock.hold(missionClockTime(def, night, gameClock.total), def.season || null);
    weather.hold(def.weather || 'clear');
    gameClock.takeJump();
    eventWorld.suspend(!def.event);
    applyClock(true);
  };
  const releaseClock = () => {
    gameClock.release();
    eventWorld.suspend(false);
    weather.hold(debugWeather);
    gameClock.takeJump();
    applyClock(true);
  };
  // Missions (js/missions.js): their pins in the open world (Enter in a start circle), the list, ?mission=<id>
  const missions = buildMissions(scene, { controllerManager, cameraSystem, selectMode, setVehiclePanel, holdClock, releaseClock, mixWeather: (id, share) => weather.mix(id, share), strike: (metres) => lightning.strikeNow(cameraSystem.camera, 0, metres), fastForward, teleportXZ: teleportTo, savePlayerState, audio: audioSystem, trafficBodies, traffic: trafficSystem, vbd, world, mapSystem, actions, rhb, eventWorld });
  /** After a jump along a lift the mobile profile's streets round the player are built anew, as on the way there
   *  (js/world-stream.js): until they stand, a few seconds at most */
  const townSettled = !world ? null : async () => {
    for (const t0 = performance.now(); performance.now() - t0 < 6000;) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const { queued, busy } = world.info();
      if (performance.now() - t0 > 900 && !queued && !busy) return;
    }
  };
  // Getting in and out (js/gta.js): the player on foot takes the vehicles standing about (on a first visit by the
  // Bahnhof Davos Platz)
  gta = buildGta({ scene, controllerManager, touchControls, actions, selectMode, rhb, missions, mapSystem, savePlayerState, traffic: trafficSystem, vbd, trafficBodies, audio: audioSystem, lifts, veil: fastForward.behindVeil, settled: townSettled, cameraSystem });
  renderVehiclePanel(); // (a taken car, bus or quad ridden on from the save: its name in the cluster, not the van's)
  // the vehicles' interiors for the 'pov' camera (js/cockpit.js; lit by the sun and the sky alone, not by the lamps round the car)
  // (the navigation leads to where the mission wants one, else to the waypoint: js/cockpit-screens.js)
  const cockpitScreens = createCockpitScreens({ mapSystem, radio, t, target: () => (missions.run?.marker?.visible ? missions.run.marker.position : null) });
  const drivers = createDrivers({ renderer }); // (who sits behind the panes)
  const cockpits = createCockpits({ controllerManager, cameraSystem, lights: [lightingSystem.sunLight, lightingSystem.hemiLight], clock: gameClock, screens: cockpitScreens });
  bindCockpitTaps({ surface: renderer.domElement, cameraSystem, screens: cockpitScreens, onRadio: () => radio.cycle(), onMap: () => mapSystem.toggleFullMap(true) });
  // The free flight (js/paraglide-free.js): with the paragliding licence, P on a slope takes the wing off the back
  const freeFlight = buildFreeFlight({ scene, controllerManager, cameraSystem, touchControls, actions, missions, progress: globalThis.__slopdavosProgress, audio: audioSystem, mapSystem, weather: () => weatherNow });
  // Skiers, snowboarders and cross-country skiers robbed of what they stand on (js/ski-theft.js): F, then away on it
  const announcements = createAnnouncements({ audio: audioSystem, rhb, lifts, eventWorld, clock: gameClock, lang: getLanguage, missions, passenger: () => controllerManager.rhbPassenger || (controllerManager.activeMode === 'rhb' && rhb.trains?.find((q) => q.manual)) || null, bus: () => sideIncome.bus });
  const dispatch = createDispatch({ audio: audioSystem, lang: getLanguage, missions }); // the radio in the missions of the Rega and the police
  const flowTrail = buildFlowTrail({ scene, controllerManager, cameraSystem, missions, gta, actions, audio: audioSystem, setVehiclePanel });
  winterSports.builtOver?.(flowTrail.run.over);
  const snowPark = buildSnowPark({ scene, controllerManager, missions }); // the big air at the Bolgen and the JatzPark's line, all winter (js/snow-park.js)
  const skiTheft = buildSkiTheft({ scene, controllerManager, actions, missions, gta, audio: audioSystem, winterSports, crossCountry, setVehiclePanel });
  // The Davosersee in summer: windsurf boards and dinghies at the Strandbad (js/lake-sport.js), the wakeboard cable in the Salezerbucht (js/wake-world.js)
  const lakeParts = { scene, controllerManager, actions, missions, gta, audio: audioSystem, setVehiclePanel, weather: () => weatherNow, clock: gameClock };
  const lakeSport = buildLakeSport(lakeParts), wakeWorld = buildWakeWorld(lakeParts);
  // The zones and signs where a lift, a board or a boat can be taken (js/spot-markers.js)
  const spotMarkers = createSpotMarkers({
    scene, controllerManager, mapSystem,
    spots: [...liftSpots(lifts, { gear: () => !!controllerManager.snowGear, boarding: () => (gta.action?.kind === 'lift' ? gta.action.lift : null) }), ...lakeSport.spots, ...wakeWorld.spots],
    quiet: () => missions.active || controllerManager.activeMode === 'lift' || !!controllerManager.paragliding
  });
  // The other paragliders over the valley, by day in fair weather (not on phones: a draw and two shader modules for a few pixels)
  const skyGliders = QUALITY.mobile ? null : buildSkyGliders(scene, { weather: () => weatherNow });
  glidingNow = () => freeFlight.gliding; // (only now: building it lists the actions, and they ask)
  // Money in the open world (js/side-income-world.js): taxi rides for whoever drives a car, bottles and crystals to pick up
  const sideIncome = buildSideIncome({ scene, controllerManager, missions, mapSystem, gta, vbd, wallet: missions.wallet, flashFrancs: missions.flashFrancs, guests: trafficSystem.guests });
  // The player's homes (js/homebase-world.js): for sale at their doors, their cars in the bays, let during the WEF
  const homebase = buildHomebase({ scene, controllerManager, missions, mapSystem, gta, wallet: missions.wallet, flashFrancs: missions.flashFrancs, say: sideIncome.say, fastForward, teleport: userTeleport, income: () => missions.dailyIncome() });
  // What js/gta-damage.js needs of the rest: the rain on the road, the word at the top, the homes' yards
  Object.assign(gta.damage, { weather: () => weatherNow, say: sideIncome.say, homes: () => BASES.filter((b) => homebase.store.has(b.id)).map((b) => b.door) });
  // What the people of an event's set get out of the way of (js/event-people.js): the player's vehicle on the ground, the police behind it
  const eventCarList = [], eventCarMe = { x: 0, z: 0, vx: 0, vz: 0, halfW: 1, halfL: 2.3 };
  function eventCars() {
    eventCarList.length = 0;
    const mode = controllerManager.activeMode, e = controllerManager.getActiveEntity();
    if (mode !== 'person' && e && e.position.y - controllerManager.getGroundHeight(e.position.x, e.position.z, mode) < 2.2) {
      const box = playerContact(mode, e.dims), sin = Math.sin(e.heading || 0), cos = Math.cos(e.heading || 0), v = e.speed || 0;
      eventCarList.push(Object.assign(eventCarMe, { x: e.position.x, z: e.position.z, vx: sin * v + (e.vx || 0), vz: cos * v + (e.vz || 0), halfW: box?.halfW ?? 0.6, halfL: box?.halfL ?? 1.2 }));
    }
    if (wefPursuit.pursuit.on) eventCarList.push(...wefPursuit.pursuit.cops);
    return eventCarList;
  }
  const solidTouch = { nx: 0, nz: 0, depth: 0 };
  function solidThere(x, z, y) {
    for (const c of controllerManager.nearColliders(x, z, 1)) if (controllerManager.boxContact(c, x, y, z, 0, 0.3, 0.3, 1.7, solidTouch)) return true;
    return false;
  }
  const looseKnock = (x, y, z, speed) => audioSystem.crash({ a: controllerManager.getActiveEntity(), b: eventCarMe, x, y, z, speed: Math.min(speed, 5) }); // (a cone struck: js/event-loose-props.js)
  // The police behind whoever puts others in danger, or drives into the WEF's closed streets (js/wef-pursuit-world.js)
  const wefPursuit = buildWefPursuit({
    scene, controllers: controllerManager, eventWorld, traffic: trafficSystem, camera: () => cameraSystem.camera, solid: solidThere, trafficBodies, missions, takeover: () => gta?.takeover, taxi: () => sideIncome.taxi, wallet: missions.wallet,
    say: sideIncome.say, veil: fastForward.behindVeil, teleport: userTeleport, mapSystem, setText: setLocalizedText, audio: audioSystem.sources, voiceAudio: audioSystem, finish: finishLateScenery
  });
  // The closed airspace over the Kongresszentrum during the WEF, for whoever flies about freely (js/wef-airspace-world.js)
  const wefAirspace = buildWefAirspace({ scene, controllers: controllerManager, cameraSystem, eventWorld, missions, freeFlight, wallet: missions.wallet, veil: fastForward.behindVeil, teleport: userTeleport, mapSystem, audio: audioSystem, chase: () => { if (cameraSystem.activePresetId !== 'chase') selectCamera('chase', true); } });
  // A night in the van with the pop-up roof (js/camper-sleep-world.js)
  const camperSleep = buildCamperSleep({
    scene, controllerManager, missions, mapSystem, gta, actions, clock: gameClock, applyClock, fastForward, pursuit: wefPursuit, clear: wefPursuit.clear, wallet: missions.wallet, say: sideIncome.say,
    chase: () => { if (cameraSystem.activePresetId !== 'chase') selectCamera('chase', true); }
  });
  // Going out (js/nightlife-world.js): a drink at the bars' doors, dancing in the clubs; for the fun of it, no mission
  const nightlife = buildNightlife({
    scene, controllerManager, cameraSystem, missions, mapSystem, gta, actions, clock: gameClock, wallet: missions.wallet, say: sideIncome.say, pursuit: wefPursuit, audio: audioSystem, touch: touchControls
  });
  // The Casino Davos on the Arkadenplatz (js/casino-world.js): roulette, blackjack and the machines, with the player's own francs
  const casino = buildCasino({
    scene, controllerManager, cameraSystem, missions, mapSystem, gta, actions, clock: gameClock, wallet: missions.wallet, say: sideIncome.say, audio: audioSystem, touch: touchControls
  });
  audioSystem.sources.lines = vbd.buses;
  audioSystem.sources.worn = () => gta?.takeover?.body ?? null; // (which engine and which horn the player's car has: js/audio-engines.js)
  // «Hochsaison» (js/story-world.js): the story's chapters over the money, the missions and the homes; a thread, no mode
  const story = buildStory({ missions, wallet: missions.wallet, homebase, say: sideIncome.say, teleport: userTeleport });
  actions.layer('look', [hint(['Drag'], 'Orbit', () => modeNow() !== 'helicopter')]);
  // The register's keyboard: after the missions' own capture listeners; nothing while the map, the missions' list or
  // a mission's intro is open
  bindKeyboard(actions, { blocked: () => mapSystem.isFullMapOpen || !!missions.listOpen || missions.run?.phase === 'intro' || !!homebase?.dialogOpen || !!camperSleep?.dialogOpen || !!nightlife?.dialogOpen || !!story?.dialogOpen });
  renderHints();
  // The play time and the ways of travel (js/play-stats.js), counted from the first frame shown
  const playStats = createPlayStats();
  // The public heat map and its live dots (heatmap.html): a signed-in player's trail (js/heat-trail.js, started and
  // sent by js/account-sync.js), and everybody's place now (js/live-beacon.js; off in the menu)
  // (not from the development server, where it is no player's game: ?live switches it on there for a check)
  const publicTrail = !/^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(location.hostname) || /[?&]live\b/.test(location.search);
  const heatTrail = createHeatTrail();
  setOnTally((key, at) => heatTrail.mark(key, at));
  const liveBeacon = createLiveBeacon();
  const liveButton = document.getElementById('btn-live'), liveState = document.getElementById('live-state');
  const updateLiveButton = () => {
    const on = liveEnabled();
    liveButton?.setAttribute('aria-pressed', String(on));
    if (liveState) setLocalizedText(liveState, on ? 'On' : 'Off');
  };
  liveButton?.addEventListener('click', () => { setLiveEnabled(!liveEnabled()); updateLiveButton(); });
  updateLiveButton();
  // How much of the town is drawn (js/quality.js LEVELS): measured while one plays (js/quality-governor.js), or set in the menu
  const graphicsButton = document.getElementById('btn-quality'), graphicsState = document.getElementById('quality-state');
  let graphicsMode = GRAPHICS.mode, governor = GRAPHICS.fixed ? null : createGovernor(GRAPHICS), lastFrameAt = 0;
  // (what was measured stays beside a level set by hand, for when it is Automatic's turn again)
  let measured = { level: governor ? governor.level : GRAPHICS.measured, ceiling: GRAPHICS.ceiling };
  const keepGraphics = () => {
    if (governor) measured = { level: governor.keep, ceiling: governor.ceiling };
    saveGraphics(localStorage, KEYS.quality, { profile: QUALITY.name, mode: graphicsMode, ...measured });
  };
  function drawLess({ level, pixels = false }) {
    setLevel(level);
    residential?.reach(LIVE.detail);
    renderer.setPixelRatio(pixelRatioNow(pixels));
    keepGraphics();
  }
  if (LIVE.level < 3) residential?.reach(LIVE.detail);
  const showGraphics = () => { if (graphicsState) setLocalizedText(graphicsState, { auto: msg('Automatic', 'Automatisch'), ultra: BUILT_ULTRA ? 'Ultra' : msg('Ultra (from the next start)', 'Ultra (ab dem nächsten Start)'), high: msg('High', 'Hoch'), medium: msg('Medium', 'Mittel'), low: msg('Low', 'Niedrig') }[graphicsMode]); };
  graphicsButton?.addEventListener('click', () => {
    do graphicsMode = MODES[(MODES.indexOf(graphicsMode) + 1) % MODES.length]; while (graphicsMode === 'ultra' && QUALITY.name !== 'desktop'); // (Ultra: the desktop's only)
    if (governor) measured = { level: governor.keep, ceiling: governor.ceiling };
    if (graphicsMode === 'auto') measured.level ??= likelyLevel();
    governor = graphicsMode === 'auto' ? createGovernor(measured) : null;
    drawLess({ level: governor ? governor.level : FIXED[graphicsMode] });
    showGraphics();
  });
  showGraphics();
  /** A frame took `js` ms of JavaScript, from `now` on (the frame's clock) */
  function paced(now, js) {
    const gap = now - lastFrameAt;
    lastFrameAt = now;
    if (!governor || !boot.finished || !(gap > 0)) return;
    const quiet = !document.hidden && !mapSystem.isFullMapOpen && !xr?.presenting && !fastForward.running && missions.run?.phase !== 'intro' && !missions.run?.hooks?.race;
    const change = governor.frame(gap, js, quiet);
    if (!change) return;
    console.info(`[graphics] level ${change.level}${change.pixels ? ', fewer pixels' : ''}: ${governor.last.pace.toFixed(1)} ms a frame, ${governor.last.busy.toFixed(1)} ms of it JavaScript`);
    drawLess(change);
  }
  const travelNow = () => travelKind({
    mode: controllerManager.activeMode,
    passenger: !!controllerManager.rhbPassenger,
    body: gta?.takeover?.body,
    mission: missions.run?.def,
    // (a horn sledge mounted in a mission's middle, js/missions-sledge.js: the Fondue Night is on foot until its ride)
    rider: missions.run?.snow ? (missions.run.snow.board ? 'board' : 'ski') : missions.run?.sl?.mounted ? 'sledge' : null,
    gliding: freeFlight.gliding,
    gear: skiTheft.kind || (flowTrail.sledging ? 'sledge' : null) || lakeSport.kind || wakeWorld.kind
  });
  markInit('ui');
  await breathe();

  // The loading screen stays up while the shaders compile (precompileShaders() & the warm-up frame, see the loop) and
  // until the first frame is on screen
  loading.say('Bringing Davos to life…');

  // (the camera to the player, as the first frame will have it: what is near and in view goes by it)
  cameraSystem.resetForTeleport();
  cameraSystem.update(0.001, 0);
  // The terrain chunks around the start in full (the rest stream in and out with the camera, js/terrain.js)
  streamTerrain(cameraSystem.camera.position, { all: true });
  // (?qset=precompile:false skips it: everything then compiles when it first comes into view)
  const late = QUALITY.precompile !== false && QUALITY.precompileAll && renderer.backend.isWebGPUBackend ? lateShaders(renderer, scene) : null;
  if (QUALITY.precompile !== false) {
    await precompileShaders({
      renderer, renderPipeline, scene, camera: cameraSystem.camera, scenePass: skipped('postfx') ? null : scenePass, sceneMRT,
      status: loading.status, mark: markInit, boot, late
    });
  }
  // (the mobile profile: what the precompile uploaded leaves JavaScript before the first frame adds its own)
  if (QUALITY.mobile) releaseStatic();
  await breathe();
  markInit('compile');

  // 6. Animation Loop
  let lastTime = performance.now();
  let elapsed = 0;
  let frameCount = 0;
  let fpsTimer = 0;
  let nextPlayerSave = 0;
  let warmedUp = false; // see the first frame below
  let tidiedAt = 0; // (while the first view is being drawn piece by piece)
  let nextCheckpoint = 0;
  // Look a little way down the street without growing the detail radius.
  // Keep the ground under the camera in range even when looking back.
  const ahead = new THREE.Vector3();
  const updateNearby = () => residential.update(ahead.x, ahead.z);
  const updateLandmarks = () => landmarks?.update(cameraSystem.camera.position, ahead);
  const buildTurns = createBuildTurns(); // (the phone: one builder a frame, js/build-turns.js)
  let groundBuilt = false;
  let warming = false; // (the warm-up frame is drawn, its pipelines are being built)
  let drewView = false;
  const drawView = () => {
    drewView = true; if (!warmedUp) between?.nudge();
    drawBudget?.begin();
    if (warmedUp) late?.before();
    let deferred = 0;
    try {
      renderPipeline.render();
    } finally {
      late?.after();
      deferred = drawBudget?.end() ?? 0;
    }
    return deferred;
  };

  if (elFps) elFps.textContent = '60';

  const frameGuard = createFrameGuard({
    storage: localStorage,
    notify: (text) => showFault(`Spielfehler: ${text}`, reloadAfterGone),
    gone: (text) => deviceGone(text, whenGone),
    // what was going on: how long the page had run, and the last shader it asked for (js/gpu-diagnostics.js)
    context: () => {
      const log = globalThis.__slopdavosShaders, shader = log?.last?.at(-1), t = performance.now();
      return `[up ${Math.round(t / 1000)} s, ${log?.modules ?? '?'} shaders${shader ? `, last ${Math.round((t - shader.t) / 1000)} s ago: ${shader.label} ${shader.length} B` : ''}]`;
    }
  });
  const gameFrame = (now) => {
    // (a VR session's frames carry the headset's clock, and the first window frame after one may come without a time:
    // the page's own clock then, so that no step is ever NaN)
    if (!Number.isFinite(now) || Math.abs(now - lastTime) > 60000) now = performance.now();
    const rawDt = (now - lastTime) * 0.001;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    elapsed += dt;

    // The game's clock on wall time, so that a day stays 24 minutes at any frame rate (a hidden tab's gap counts as 1 s)
    const realDt = Math.min(Math.max(rawDt, 0), 1);
    gameClock.tick(realDt);
    stJohann.setTime(gameClock.minute); // (the church clock's hands: two uniforms)
    stationCanopies.setTime(gameClock.minute, (Date.now() / 1000) % 60); // (the platforms' clocks: three)
    lightStepIn -= realDt;
    if (gameClock.takeJump()) applyClock(true);
    else if (lightStepIn <= 0) applyClock();
    lightingSystem.turnSky(gameClock.minute, gameClock.winterBlend, realDt); // (the sun, the moon, the stars and the shadows wander every frame)

    // Update 3rd-person controllers, camera, signals, traffic & vehicle collisions, building LODs, and dynamic shadow focus
    if (xr?.presenting) { xr.update(dt); xrPadControls.update(dt); } // (the headset's controllers, js/xr.js)
    else gamepadControls.update(dt);
    // The trains first: in the rhb mode the player rides in one, and the controllers follow its cab this frame
    rhb.update(dt, { player: controllerManager.getActiveEntity().position, total: gameClock.total });
    parsennRooms.update(dt, { eye: cameraSystem.camera.position, player: controllerManager.getActiveEntity(), mode: controllerManager.activeMode });
    jochTerrace.update(dt, { eye: cameraSystem.camera.position, player: controllerManager.getActiveEntity(), mode: controllerManager.activeMode, weather: weatherNow, minute: gameClock.minute, running: liftOpen('Parsennbahn|1160') });
    bergbahnen.update(dt, cameraSystem.camera.position); // (the cabins far from the camera move every fourth frame)
    vbd.update(dt, { player: controllerManager.getActiveEntity().position, barriers: levelCrossings.bodies, camera: cameraSystem.camera.position, traffic: trafficSystem });
    levelCrossings.update(dt, { traffic: trafficSystem, buses: vbd.bodies, player: controllerManager.getActiveEntity(), mode: controllerManager.activeMode, camera: cameraSystem.camera.position,
      ring: (at) => audioSystem.ring(at), knocked: (x, y, z, speed) => audioSystem.crash({ a: controllerManager.getActiveEntity(), b: levelCrossings.group, kind: 'post', x, y, z, speed: Math.min(speed, 6) }) });
    controllerManager.update(dt, elapsed);
    stepParkedCars(dt); // the parked cars the player has shoved slide on (js/loose-cars.js)
    constrainToTunnel(controllerManager.getActiveEntity().position);
    if (warmedUp) {
      const kind = travelNow(), body = controllerManager.getActiveEntity().position;
      playStats.tick(realDt, kind, body);
      // (a mission's vehicle that leaves the walker behind, the funicular's cab: the place is the vehicle's, on rails)
      const ride = vehiclePanelNow()?.at?.();
      if (publicTrail) {
        heatTrail.tick(ride ? 'train-driver' : kind, ride || body);
        liveBeacon.tick(ride ? 'train-driver' : kind, ride || body);
      }
    }
    cameraSystem.update(dt, elapsed);
    cameraSystem.camera.position.toArray(life.eye); // (whose faces live: js/character/life.js)
    life.cold = gameClock.isWinter && !missions.run ? Math.min(1, 0.4 + (gameClock.minute < 420 || gameClock.minute > 1080 ? 0.4 : 0) + (weatherNow.id === 'snow' ? 0.4 : 0)) : 0;
    streetDetails.signalClock.value = elapsed;
    parkingTraffic?.update(dt, controllerManager.getActiveEntity().position, !!missions.run?.def.quietParking);
    trafficSystem.update(
      dt,
      elapsed,
      cameraSystem.currentPos,
      controllerManager.getActiveEntity(),
      controllerManager.activeMode,
      cameraSystem.camera
    );
    highwayTraffic.update(dt, cameraSystem.camera, controllerManager.getActiveEntity(), controllerManager.activeMode);
    trams.update(dt, { vehicles: [trafficSystem.cars, trafficSystem.buses, trafficSystem.bikes], player: controllerManager.getActiveEntity().position });
    trams.collidePlayer(controllerManager.getActiveEntity(), controllerManager.activeMode, controllerManager);
    rhb.collidePlayer(controllerManager.getActiveEntity(), controllerManager.activeMode, controllerManager);
    vbd.collidePlayer(controllerManager.getActiveEntity(), controllerManager.activeMode, controllerManager);
    if (!document.hidden && now >= nextPlayerSave) {
      savePlayerState();
      nextPlayerSave = now + 5000;
    }
    cityBlocks.update(cameraSystem.currentPos.x, cameraSystem.currentPos.z);
    if (streetDetails.update) streetDetails.update(cameraSystem.camera);
    lightingSystem.update(cameraSystem.currentPos);
    surround?.update(mirrorsAt());
    snowfall.update(cameraSystem.camera);
    { const at = controllerManager.getActiveEntity(), p = at?.position || at; grassHouses = controllerManager; grass.update(cameraSystem.camera.position, p && { x: p.x, y: p.y, z: p.z, r: controllerManager.activeMode === 'person' ? 0.5 : 1.7 }); }
    stepFlags(dt, weatherNow.wind); // the flags wave (js/flag-wave.js)
    rainfall.update(cameraSystem.camera);
    lightning.update(realDt, cameraSystem.camera);
    skiBodies.update(dt); // whom the skiers give way to: the player, the vehicles standing about
    const onTrails = skiersOut(gameClock.minute, gameClock.winterBlend, true); // (at night nobody is on skis)
    eventWorld.update(dt, { camera: cameraSystem.camera.position, total: gameClock.total, minute: gameClock.minute, player: controllerManager.getActiveEntity(), mode: controllerManager.activeMode, cars: eventCars, buses: vbd.bodies, traffic: trafficSystem, onLeap: (c, x, z) => { if (c === eventCarMe) wefPursuit.note('people', x, z); }, solid: solidThere, knocked: looseKnock });
    wefPursuit.update(dt);
    wefAirspace.update(dt);
    crossCountry.update(dt, cameraSystem.camera, skiBodies.bodies, onTrails);
    { const at = cameraSystem.camera.position; winterHikers.update(dt, cameraSystem.camera, roadBodies(skiBodies.bodies, trafficBodies, trafficSystem.cars || [], at.x, at.z, 420, hikersMind), onTrails); }
    if (frameCount % 15 === 3) actions.poll();
    mapSystem.update();
    summitLabels?.update(cameraSystem.camera, dt, !mapSystem.isFullMapOpen);
    radio.sync();
    if (warmedUp || drawBudget) updateSceneCulling(cameraSystem.camera.position);
    if (QUALITY.golfReach > 0) { const golf = (golfCourse ||= scene.getObjectByName('Golf Club Davos')); if (golf) golf.visible = winter.value < 1 && golf.userData.reach(cameraSystem.camera.position); } // (under the snow it was still drawn: 76,000 triangles nobody saw)
    swissStream?.updateRoofDetail(cameraSystem.camera.position); // sharp roof crops near the camera
    parking.update(cameraSystem.camera.position); // parked cars: full near the camera, proxies farther
    nearParts?.update(cameraSystem.camera.position); // the viaducts, underpasses and station rooms near it, on the phone
    surveyWalls.update(cameraSystem.camera.position); // the surveyed garden walls near it
    groundMarkings.update(cameraSystem.camera.position); // the traced road paint near the camera
    if (residential && !scenery) {
      // (desktop and the headset: the house groups' detail cells follow the look-ahead every frame, one cell's build
      // at a time; the phone's take their turn in its scenery queue below)
      cameraSystem.camera.getWorldDirection(ahead);
      ahead.y = 0;
      residential.update(ahead.multiplyScalar(45).add(cameraSystem.camera.position).x, ahead.z);
    }
    if (world) {
      const p = controllerManager.getActiveEntity().position;
      world.update(p.x, p.z, cameraSystem.camera.position);
      if (winter.value > 0) winterSnow?.update(p.x, p.z);
    }
    winterSports.keepOut?.(missions?.run?.slopes || eventWorld.slopes); // (a mission's course at the foot of a run: js/missions-nordic.js)
    winterSports.update(dt, cameraSystem.camera, skiBodies.bodies, skiersOut(gameClock.minute, gameClock.winterBlend)); // skiers and snowboarders near the camera (winter only)
    if (!skipped('winter')) groomMap.update(dt, cameraSystem.camera.position, controllerManager); // the snow's wear, the groomer's tracks
    missions.update(dt, controllerManager, cameraSystem); // the mission's clock, progress and markers; else the pins in the world
    nightlife.update(dt); // a drink, its after-effects, the club (whose camera is placed here like a mission's)
    casino.update(dt); // the evening at the tables, its camera the same way
    // the terrain chunks' full geometry near the camera, coarse farther (after the missions: a mission's own camera — the
    // Parsennbahn's cab far from the waiting player — has been placed by now)
    { const t = performance.now(); streamTerrain(cameraSystem.camera.position); groundBuilt = performance.now() - t > 2.5; }
    // (and the ear, for the same reason: it is where the picture is taken, not with the player waiting at the roadside)
    audioSystem.update(dt, elapsed, cameraSystem.camera, lightingSystem.activePresetId === 'midnight');
    { const e = controllerManager.getActiveEntity(); announcements.update(dt, e.position, controllerManager.activeMode, e.speed); dispatch.update(dt); } // the loudspeakers on the platforms, in the cabins, at the Postplatz
    gta.update(dt, cameraSystem.camera); // getting in and out, the parked vehicles (js/gta.js)
    snowPark.update(dt, cameraSystem.camera);
    flowTrail.update(dt, cameraSystem.camera); // the Chüggelibahn's walls and jumps in summer, the Rinerhorn's sled run in winter, and the ride down them
    winterScenery?.loipen?.userData.update(cameraSystem.camera.position); // the walls of snow along the Loipen, round the camera
    skiTheft.update(dt, cameraSystem.camera); // on somebody's skis: the snow off them, and off they come when a mission starts
    lakeSport.update(dt, cameraSystem.camera); // the sails on the lake, one's own among them
    wakeWorld.update(dt, cameraSystem.camera); // the wakeboard cable, and whoever rides it
    spotMarkers.update(dt, cameraSystem.camera);
    freeFlight.update(dt); // the wing off the back with the licence: its flight's clouds, vario and HUD
    skyGliders?.update(dt, cameraSystem.camera);
    sideIncome.update(dt); // the taxi's passengers, the line bus, the snow plough, the crystals lying about
    camperSleep.update(dt); // the night in the van: its roof, the clock running ahead, the patrol that sees it
    homebase.update(camperSleep.asleep); // the homes' signs; the rents by the game hour, the wages on payday
    story.update(dt); // the story's chapters: a look at the goals, the notes
    if (warmedUp || drawBudget) trafficSigns.update(cameraSystem.camera.position);
    // (in a closed cab nothing falls round the eye: the snow and the rain begin beyond its glass)
    const closedCab = cockpits.shown?.kind === 'cabin' || cockpits.shown?.kind === 'heli';
    snowfall.setCabin?.(closedCab);
    rainfall.setCabin?.(closedCab);
    drivers.update(controllerManager.activeMode === 'car' ? controllerManager.entities.car.cockpit?.wear : null);
    cockpits.update(dt); // the interior round the 'pov' camera, its needles and wheel (hung on the vehicle: before its matrices)
    // Traffic collisions can move the player after controller updates; finalize moving hierarchies here.
    for (const root of dynamicRoots) root.updateMatrixWorld();
    (staticDraws || relief)?.update(cameraSystem.camera.position);
    if (frameCount % 15 === 7) for (const { mesh } of Object.values(controllerManager.entities)) { // (what the player left standing kilometres away: js/static-draws.js leanWalk passes it over)
      if (mesh?.isObject3D && (mesh.position.x || mesh.position.z)) mesh.behindRelief = mesh.position.distanceToSquared(cameraSystem.camera.position) > 4000 ** 2;
    }

    // Render frame via TSL RenderPipeline (SSR + Bloom)
    if (!warmedUp && !QUALITY.mobile && !warming) {
      // First frame = pipeline warm-up behind the loading screen, for what precompileShaders() can't reach (the shadow
      // map passes): with frustum culling off, every visible material's pipelines compile now instead of stalling the
      // first time the camera turns towards it (one chunk / shadow stand-in per shared pipeline is enough)
      const culled = [];
      const pipelines = new Set();
      scene.traverseVisible((o) => {
        const pipeline = o.userData.sharesPipelineWith || o;
        if (pipelines.has(pipeline)) return;
        pipelines.add(pipeline);
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
      });
      late?.begin(); // (side by side: one after the other the shadow maps' took 7 s on a first visit)
      renderPipeline.render();
      for (const o of culled) o.frustumCulled = true;
      warming = true;
    }
    if (warming && !warmedUp) {
      if (late?.waiting) return;
      markInit('warmup');
    }
    // (not behind the full map: it covers the screen, js/town-map.js fullMapCovers)
    let others = null; // (the houses' and models' turn to be built at)
    if (xr?.presenting) xr.render(); // (both eyes, without the post-processing chain: js/xr.js)
    else if (!warmedUp || !mapSystem.fullMapCovers) {
      const deferredDraws = drawView();
      if (boot.finished && scenery && !document.hidden) {
        const camera = cameraSystem.camera;
        camera.getWorldDirection(ahead);
        ahead.y = 0;
        ahead.multiplyScalar(45).add(camera.position);
        others = () => scenery.frame(deferredDraws, updateNearby, updateLandmarks);
        if (boot.tracking && now >= nextCheckpoint) {
          nextCheckpoint = now + 1000;
          boot.checkpoint(`world · houses ${residential.info().parts} · models ${landmarks?.info().near ?? '-'} · geo ${renderer.info.memory.geometries} · shaders ${shaderLog?.modules ?? '-'}`);
        }
      }
      if (!warmedUp && deferredDraws) {
        loading.say(msg('Preparing the first view…', 'Die erste Ansicht wird aufgebaut …'));
        if (tidying && now - tidiedAt > 700) { tidiedAt = now; releaseStatic(); tidyMemory(); } // (what is on the GPU by now, and the materials' garbage)
        return;
      }
    }
    buildTurns(groundBuilt, others);
    if (!warmedUp) {
      warmedUp = true;
      swissStream?.endWarmup?.(); // (the buildings' later materials: compiled by now, js/swissbuildings3d.js)
      staticDraws?.start();
      markInit('firstFrame');
      // The loading screen stays up until the GPU has got through the first frame (and the pipelines its warm-up
      // compiled), i.e. until the city is actually on screen
      const device = renderer.backend.device;
      Promise.resolve(device && device.queue.onSubmittedWorkDone()).then(() => {
        if (!tidying) return null;
        releaseStatic(); // (before the streaming, the sound and the account add theirs)
        return tidyMemory();
      }).then(() => {
        markInit('gpu');
        boot.done(!!scenery);
        swissStream?.resumeDistant();
        console.log(`[init] ${initTimings.join(', ')}`);
        // The optional account (js/account-ui.js), once the city stands: no part of a guest's start
        import('./account-ui.js').then(({ startAccount }) => startAccount({
          save: () => { savePlayerState(); gameClock.save(); },
          leaving: leavePage,
          missionActive: () => missions.active,
          // (a guest's free time is up, js/guest-gate.js: the game stands still behind the sign-in)
          pause: () => { renderer.setAnimationLoop(null); audioSystem.suspend(); radio.hold(); document.exitPointerLock?.(); },
          progress: globalThis.__slopdavosProgress,
          heat: publicTrail ? heatTrail : null
        })).catch(() => { /* the game goes on without it */ });
        markWorldReady();
        applyViewLink();
        // Spike test hooks (tools/probe.mjs, evidence screenshots)
        window.__slopdavos = {
          ready: true, firstFrameAt: performance.now(), init: initTimings.join(', '),
          backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL fallback',
          scene, renderer, cameraSystem, controllerManager, TELEPORT_LOCATIONS, trafficSystem, swissBuildings: swissStream, trams, rhb, vbd, eventWorld, wefPursuit, levelCrossings, trafficSigns, mapSystem, radio, audio: audioSystem,
          teleport(key) { const l = TELEPORT_LOCATIONS[key]; return teleportTo(l.x, l.z, l.heading); },
          teleportXZ(x, z, heading = 0) { return teleportTo(x, z, heading); },
          mode(m) { selectMode(m); },
          camera(id) { selectCamera(id, true); },
          time(id) { if (id === 'run') gameClock.freeze(false); else selectTime(id); },
          // (a weather held, as ?weather=: clear, fair, cloudy, overcast, fog, rain, snow; 'run' lets the clock's course go on)
          weather(id) { weather.hold(id === 'run' ? null : id); applyClock(true); return weatherNow; },
          lightning(hold = 0) { lightning.strikeNow(cameraSystem.camera, hold); },
          clock: gameClock, applyClock, light: lightingSystem, surround, colorGrade, occlusion, fastForward,
          setCamera(px, py, pz, tx, ty, tz) {
            cameraSystem.fixedPos = new THREE.Vector3(px, py, pz); cameraSystem.fixedLook = new THREE.Vector3(tx, ty, tz);
            selectCamera('fixed', true);
          },
          info() { return renderer.info ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null; },
          quality: QUALITY, world, residential, landmarks, xr, // (xr: the VR headset's rig, js/xr.js; null off the 'quest' profile)
          get gta() { return gta; }, skyGliders, sideIncome, homebase, camperSleep, nightlife, casino, story, parkingTraffic, // (the GTA mode: its stand-ins, the taken vehicles, js/gta.js)
          cockpits, drivers,
          releasedGeometry() { return { ...releasedGeometryStats(), MB: Math.round(releasedMB) }; },
          flatDraws() { return flatDrawStats(); },
          farGeometry() { return farGeometryStats(); },
          shaderModules() { return shaderModuleStats(); },
          drawBudget: drawBudget?.info, staticDraws, relief, late,
        };
        initTimings = null;
        loading.done();
        audioSystem.ready = true;
        releaseCutBuffers();
        // From now on, every few seconds: the static scenery's vertex data leaves JavaScript once it is on the GPU
        // (js/gpu-memory.js; what has not been drawn yet keeps its arrays until it is)
        releaseStatic();
        setInterval(releaseStatic, 5000);
        if (sweepFar) setInterval(() => sweepFar(scene, cameraSystem.camera), 5000);
        setTimeout(buildDeferred, 2000);
        setTimeout(() => winterScenery?.later().catch((error) => console.warn('[winter]', error)), 1500);
        if (tidying) { clearInterval(tidier); between.stop(); tidyMemory(); tidier = keepTidy(QUALITY.tidyEvery, { playing: true }); calmAt = performance.now() + 40000; }
        loading.progress(1);
        memHud?.startMemHud({ renderer, scene, state: () => ({ season: gameClock.season, winterScenery: winterSceneryPending() ? 'not built' : 'built' }) });
      }, (error) => {
        const message = `First frame failed: ${errorText(error)}`;
        boot.error(message);
        deviceGone(message, whenGone);
      });
    }

    // Telemetry uses wall time, not the clamped simulation step, so slow frames and high-refresh displays report
    // their actual frame rate (updates DOM every 250ms).
    frameCount++;
    fpsTimer += Math.max(0, rawDt);
    if (fpsTimer >= 0.25) {
      const currentFps = Math.round(frameCount / fpsTimer);
      frameCount = 0;
      fpsTimer = 0;

      const activeEnt = controllerManager.getActiveEntity();
      const mode = controllerManager.activeMode;
      const vp = vehiclePanelNow(), at = vp?.at?.() || activeEnt.position;
      const kmh = Math.round(Math.abs((typeof vp?.speed === 'function' ? vp.speed() : activeEnt.speed) || 0) * 3.6);
      const topKmh = (typeof vp?.topSpeedKmh === 'function' ? vp.topSpeedKmh() : vp?.topSpeedKmh) || activeEnt.topSpeedKmh || VEHICLE_SPECS[mode]?.topSpeedKmh || 80; // (the mode's: js/vehicle-specs.js)
      const altitudeM = Math.round(at.y + FRAME.H0); // metres above sea level (m ü. M.)

      renderClock();
      // (the vehicle's name: changed by a body worn or given back without a mode change, the end of a work mission)
      if ((vp?.label || activeEnt.label) !== modeLabel) renderVehiclePanel();
      fastForward.update();
      if (elFps) {
        elFps.textContent = String(currentFps);
        elFps.className = currentFps >= 50 ? 'fps-ok' : currentFps >= 30 ? 'fps-warn' : 'fps-bad';
      }
      if (elSpeed) elSpeed.textContent = String(kmh);
      if (elSpeedMeter) elSpeedMeter.style.transform = `scaleX(${Math.min(1, kmh / topKmh)})`;
      const whole = vp ? null : gta?.damage?.condition() ?? null; // (the vehicle's condition: only once it has taken something)
      if (elCondition && elCondition.hidden !== (whole === null)) elCondition.hidden = whole === null;
      if (elCondition && whole !== null) {
        elCondition.firstElementChild.style.transform = `scaleX(${Math.max(0.02, whole)})`;
        elCondition.dataset.state = whole > 0.65 ? 'good' : whole > 0.3 ? 'worn' : 'bad';
      }
      if (elAltitude) elAltitude.textContent = altitudeM.toLocaleString('de-DE');
      // The street corner of the player on the follow cameras, of the camera itself on a held view (a shared link's)
      const where = cameraSystem.getActivePreset().category === 'follow' || vp?.at ? at : cameraSystem.currentPos;
      renderLocation(getLocationLabel(where.x, where.z));
      // (in VR the same on the left wrist, js/xr-hud.js)
      if (xr?.presenting) {
        xr.updateHud({
          place: elLocation?.textContent || '', kmh, altitude: altitudeM, mode: vp?.label || activeEnt.label || '',
          time: document.getElementById('hud-clock-time')?.textContent || ''
        });
      }
    }
  };
  let primePostFX = !!drawBudget && QUALITY.precompile === false && !skipped('postfx');
  const frame = (now) => {
    if (primePostFX) {
      primePostFX = false;
      frameGuard.run(() => {
        boot.stage('postFX');
        renderEmptyFrame(renderPipeline, scene);
        markInit('postFX');
      }, () => {}, now);
      return;
    }
    drewView = false;
    const began = performance.now();
    frameGuard.run(gameFrame, () => {
      if (xr?.presenting) xr.render();
      else if (!drawBudget || !drewView) drawView();
    }, now);
    paced(now, performance.now() - began);
  };
  const queue = renderer.backend.device?.queue;
  if (QUALITY.framesInFlight && queue?.onSubmittedWorkDone) {
    // A slow shader compile can hold a frame for several seconds. Recovery handles a stuck queue without submitting
    // another copy of the scene while the first still holds its memory.
    renderer.info.autoReset = false; // (three.js resets its counts every tick, a skipped one would show nothing drawn)
    let mostFrames = 1;
    const gpuFrames = createGpuFrameLoop({
      queue,
      most: () => mostFrames,
      draw: (now) => {
        renderer.info.reset();
        frame(now);
      },
      onFailure: (text) => {
        boot.error(text);
        deviceGone(text, whenGone);
      }
    });
    const allowFrames = () => { mostFrames = framesAllowed(QUALITY.framesInFlight, { settled: boot.finished, storage: localStorage }); };
    setInterval(allowFrames, 2000);
    renderer.setAnimationLoop(gpuFrames.run);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) gpuFrames.visible(); });
  } else {
    renderer.setAnimationLoop(frame);
  }
  // Back from the background (the installed app reopened on an iPhone): iOS may have taken the GPU process away without
  // `device.lost` saying so, and the screen stays black. If the GPU doesn't answer within RESUME_MS, the player is
  // saved and the page reloads (frame-guard.js deviceGone: at most once in a while, a message otherwise)
  const RESUME_MS = 6000;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !boot.finished || !queue?.onSubmittedWorkDone) return;
    let answered = false;
    Promise.resolve().then(() => queue.onSubmittedWorkDone()).then(() => { answered = true; }, () => { answered = true; });
    setTimeout(() => {
      if (answered || document.hidden) return;
      deviceGone('GPU silent after the app came back', whenGone);
    }, RESUME_MS);
  });
}

initApp().catch((error) => {
  console.error(error);
  const status = document.getElementById('loading-status');
  if (status) status.textContent = 'Davos couldn’t open this time. Please try again.';
  document.getElementById('loading-overlay')?.classList.add('has-error');
  const retry = document.getElementById('loading-retry');
  if (retry) {
    retry.hidden = false;
    retry.onclick = () => window.location.reload();
  }
});

// The installed app (PWA, manifest.webmanifest): the service worker keeps what was loaded for the next start and for
// offline use. Not on the development server, whose edited modules must always be fetched afresh.
if ('serviceWorker' in navigator && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  const register = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  // (the module may finish after the page's load event)
  if (document.readyState === 'complete') register();
  else addEventListener('load', register);
}
