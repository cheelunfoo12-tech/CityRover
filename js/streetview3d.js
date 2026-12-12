/**
 * CityRover - Interactive 3D Street View & First-Person Cruise Simulator
 * Powered by Three.js with Web Audio sound effects, 2D tactical HUD minimap, and dynamic weather reflections
 */

class StreetView3D {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.animationFrameId = null;

        // Interaction state
        this.isUserInteracting = false;
        this.onPointerDownPointerX = 0;
        this.onPointerDownPointerY = 0;
        this.lon = 0;
        this.onPointerDownLon = 0;
        this.lat = 0;
        this.onPointerDownLat = 0;
        this.phi = 0;
        this.theta = 0;
        this.fov = 75;

        // Drive / Route simulation state
        this.isDriving = false;
        this.driveSpeed = 1.0;
        this.routeCoords = [];
        this.driveProgress = 0;
        this.driveSegmentIndex = -1;
        this.drivePathLength = 0;
        this.driveHeading = 0;
        this.driveHeadingTarget = 0;
        this.driveLookOffset = 0;
        this.cameraMode = 'hood'; // 'hood' (1st-person) | 'chase' (3rd-person)
        this.playerLaneOffset = -2.5;
        this.playerTargetLane = -2.5;
        this.cameraRoll = 0;
        this.trafficBlocked = false;
        this.overtakeCount = 0;
        this.passedVehicleIds = new Set();
        this.routeHotspotsPlaced = [];
        this.nearbyHotspot = null;
        this.arrivalReached = false;
        this.stopAtDestination = false;
        this.weatherCondition = 'clear';
        this.lastFrameTimestamp = null;
        this.lastHudSyncTimestamp = 0;
        this.streetEnvironment = null;
        this.routeEnvironment = null;
        this.routeTraffic = [];
        this.cars = [];
        this.trees = [];
        this.roadMesh = null;
        this.rainParticles = null;
        this.buildingGroup = null;
        this.staticWindowMesh = null;
        this.routeWindowMaterial = null;
        this.routeLampHeadMaterial = null;
        this.playerVehicle = null;
        this.playerHoodGroup = null;
        this.playerBrakeMaterials = [];
        this.playerHeadlights = [];
        this.activeHotspot = null;
        this.activeRouteObj = null;
        this.routeHotspots = [];
        this.currentStreetName = 'Broadway Arterial';
        this.overheadGantrySign = null;
        this.keysPressed = new Set();
        this.hornFlashUntil = 0;

        // Audio state (Web Audio API - zero external assets)
        this.audioCtx = null;
        this.isMuted = false;
        this.engineOsc = null;
        this.engineGain = null;
        this.engineFilter = null;
        this.rainGain = null;
        this.currentGear = 1;
        this.lastTickSegmentIndex = -1;

        // Minimap canvas
        this.minimapCanvas = null;
        this.minimapCtx = null;

        this.init();
    }

    init() {
        if (!this.container) return;

        if (typeof THREE === 'undefined') {
            this.container.innerHTML = `
                <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:14px;background:#060910;text-align:center;padding:20px;">
                    <span style="font-size:42px;margin-bottom:12px;">🏙️</span>
                    <strong style="color:#f8fafc;font-size:18px;">3D Street View Simulator</strong>
                    <p style="margin-top:8px;max-width:380px;line-height:1.4;">WebGL 3D environment connecting. First-person cruise and 360° street panorama ready.</p>
                </div>
            `;
            return;
        }

        const width = this.container.clientWidth || 800;
        const height = this.container.clientHeight || 500;

        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e17);
        this.scene.fog = new THREE.FogExp2(0x0e1726, 0.008);

        // Camera
        this.camera = new THREE.PerspectiveCamera(this.fov, width / height, 0.1, 1000);
        this.camera.position.set(0, 1.8, 0); // Eye-level (driver/pedestrian height)
        this.camera.target = new THREE.Vector3(0, 1.8, -10);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.setSize(width, height);
        const lowPowerDevice = window.innerWidth < 768 ||
            (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerDevice ? 1.5 : 2));
        if (THREE.sRGBEncoding !== undefined) {
            this.renderer.outputEncoding = THREE.sRGBEncoding;
        }
        if (THREE.ACESFilmicToneMapping !== undefined) {
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.05;
        }
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.container.appendChild(this.renderer.domElement);

        // Setup Lighting
        this.setupLighting();

        // Build 3D City Environment
        this.streetEnvironment = new THREE.Group();
        this.buildRoadNetwork();
        this.buildBuildings();
        this.buildSidewalkTrees();
        this.buildTrafficVehicles();
        this.buildWeatherParticles();
        this.buildOverheadGantry();
        this.scene.add(this.streetEnvironment);

        // Build player vehicle (chase car + cockpit hood)
        this.buildPlayerVehicle();

        // Setup event listeners for 360 degree pan/tilt
        this.setupEventListeners();

        // Start render loop
        this.animate = this.animate.bind(this);
        if (typeof IntersectionObserver !== 'undefined') {
            this.visibilityObserver = new IntersectionObserver(entries => {
                if (entries.some(entry => entry.isIntersecting)) {
                    this.onWindowResize();
                    this.startAnimationLoop();
                } else {
                    this.stopAnimationLoop();
                }
            });
            this.visibilityObserver.observe(this.container);
        } else {
            this.startAnimationLoop();
        }

        // Handle resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    setupLighting() {
        this.ambientLight = new THREE.AmbientLight(0xdde8ff, 0.65);
        this.scene.add(this.ambientLight);

        this.sunLight = new THREE.DirectionalLight(0xfffaed, 1.2);
        this.sunLight.position.set(40, 80, 50);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 1024;
        this.sunLight.shadow.mapSize.height = 1024;
        this.sunLight.shadow.camera.left = -120;
        this.sunLight.shadow.camera.right = 120;
        this.sunLight.shadow.camera.top = 120;
        this.sunLight.shadow.camera.bottom = -120;
        this.sunLight.shadow.camera.far = 360;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        this.sunLight.shadow.bias = -0.00015;
        this.scene.add(this.sunLight);

        // Street light accents
        const blueRim = new THREE.PointLight(0x00d2ff, 0.8, 40);
        blueRim.position.set(8, 6, -15);
        this.scene.add(blueRim);

        const warmRim = new THREE.PointLight(0xffaa44, 0.9, 40);
        warmRim.position.set(-8, 6, -25);
        this.scene.add(warmRim);
    }

    buildRoadNetwork() {
        const roadGroup = new THREE.Group();

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(220, 320),
            new THREE.MeshStandardMaterial({ color: 0x17231f, roughness: 1 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, -0.16, -100);
        ground.receiveShadow = true;
        roadGroup.add(ground);

        // Main asphalt highway surface
        const roadGeo = new THREE.PlaneGeometry(18, 300);
        const roadMat = new THREE.MeshStandardMaterial({
            color: 0x1f242d,
            roughness: 0.8,
            metalness: 0.1
        });
        this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
        this.roadMesh.rotation.x = -Math.PI / 2;
        this.roadMesh.position.set(0, 0, -100);
        this.roadMesh.receiveShadow = true;
        roadGroup.add(this.roadMesh);

        const edgeLineGeometry = new THREE.BoxGeometry(0.18, 0.035, 300);
        const edgeLineMaterial = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        [-8.35, 8.35].forEach(x => {
            const edgeLine = new THREE.Mesh(edgeLineGeometry, edgeLineMaterial);
            edgeLine.position.set(x, 0.025, -100);
            roadGroup.add(edgeLine);
        });

        // White Lane dividers (dashed lines)
        for (let z = 20; z > -250; z -= 8) {
            const dashGeo = new THREE.PlaneGeometry(0.35, 4.5);
            const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            
            // Center dash
            const dashCenter = new THREE.Mesh(dashGeo, dashMat);
            dashCenter.rotation.x = -Math.PI / 2;
            dashCenter.position.set(0, 0.02, z);
            roadGroup.add(dashCenter);

            // Left lane dash
            const dashLeft = new THREE.Mesh(dashGeo, dashMat);
            dashLeft.rotation.x = -Math.PI / 2;
            dashLeft.position.set(-4.5, 0.02, z);
            roadGroup.add(dashLeft);

            // Right lane dash
            const dashRight = new THREE.Mesh(dashGeo, dashMat);
            dashRight.rotation.x = -Math.PI / 2;
            dashRight.position.set(4.5, 0.02, z);
            roadGroup.add(dashRight);
        }

        // Sidewalk curbs (Left and Right)
        const curbGeo = new THREE.BoxGeometry(4, 0.35, 300);
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
        
        const leftCurb = new THREE.Mesh(curbGeo, curbMat);
        leftCurb.position.set(-11, 0.175, -100);
        roadGroup.add(leftCurb);

        const rightCurb = new THREE.Mesh(curbGeo, curbMat);
        rightCurb.position.set(11, 0.175, -100);
        roadGroup.add(rightCurb);

        // Pedestrian Crosswalk near origin
        for (let x = -7.5; x <= 7.5; x += 1.8) {
            const crossGeo = new THREE.PlaneGeometry(1.0, 5.0);
            const crossMat = new THREE.MeshBasicMaterial({ color: 0xfff0aa });
            const stripe = new THREE.Mesh(crossGeo, crossMat);
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(x, 0.03, -12);
            roadGroup.add(stripe);
        }

        // Street Lamp posts along sidewalk
        for (let z = 10; z > -240; z -= 25) {
            this.createStreetLamp(roadGroup, -9.5, z);
            this.createStreetLamp(roadGroup, 9.5, z, true);
        }

        this.streetEnvironment.add(roadGroup);
    }

    createStreetLamp(parent, x, z, mirror = false) {
        const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6, 8);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(x, 3, z);
        parent.add(pole);

        // Arm
        const armGeo = new THREE.BoxGeometry(1.8, 0.08, 0.08);
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(x + (mirror ? -0.8 : 0.8), 5.9, z);
        parent.add(arm);

        // Glowing lamp head
        const headGeo = new THREE.BoxGeometry(0.4, 0.12, 0.25);
        const headMat = new THREE.MeshBasicMaterial({ color: 0xfffae0 });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.set(x + (mirror ? -1.6 : 1.6), 5.8, z);
        parent.add(head);
    }

    buildSidewalkTrees() {
        const treeGroup = new THREE.Group();
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 });
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });

        for (let z = 0; z > -230; z -= 30) {
            [-11.5, 11.5].forEach(x => {
                const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 3, 6);
                const trunk = new THREE.Mesh(trunkGeo, trunkMat);
                trunk.position.set(x, 1.5, z);
                treeGroup.add(trunk);

                const foliageGeo = new THREE.ConeGeometry(1.6, 3.5, 6);
                const foliage = new THREE.Mesh(foliageGeo, foliageMat);
                foliage.position.set(x, 4.2, z);
                treeGroup.add(foliage);
            });
        }
        this.streetEnvironment.add(treeGroup);
    }

    buildOverheadGantry() {
        const gantryGroup = new THREE.Group();
        const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 });

        // Left and Right Posts
        const postGeo = new THREE.CylinderGeometry(0.25, 0.25, 9, 8);
        const p1 = new THREE.Mesh(postGeo, metalMat);
        p1.position.set(-10, 4.5, -45);
        gantryGroup.add(p1);

        const p2 = new THREE.Mesh(postGeo, metalMat);
        p2.position.set(10, 4.5, -45);
        gantryGroup.add(p2);

        // Crossbar
        const crossGeo = new THREE.BoxGeometry(20.5, 0.4, 0.4);
        const cross = new THREE.Mesh(crossGeo, metalMat);
        cross.position.set(0, 8.8, -45);
        gantryGroup.add(cross);

        // Overhead Green Signboard
        const signGeo = new THREE.BoxGeometry(10, 2.2, 0.15);
        const signMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.3 });
        this.overheadGantrySign = new THREE.Mesh(signGeo, signMat);
        this.overheadGantrySign.position.set(0, 7.5, -45);
        gantryGroup.add(this.overheadGantrySign);

        this.streetEnvironment.add(gantryGroup);
    }

    buildBuildings() {
        this.buildingGroup = new THREE.Group();
        const buildingColors = [0x1e293b, 0x0f172a, 0x1e1b4b, 0x111827, 0x312e81, 0x1e3a8a];
        const windowMatrices = [];
        const windowColors = [];

        const sides = [-18, 18];
        sides.forEach((sideX, sideIdx) => {
            for (let z = 30; z > -260; z -= 14) {
                const height = Math.floor(18 + Math.random() * 45);
                const width = Math.floor(10 + Math.random() * 5);
                const depth = Math.floor(12 + Math.random() * 6);
                const color = buildingColors[Math.floor(Math.random() * buildingColors.length)];

                const bldgGeo = new THREE.BoxGeometry(width, height, depth);
                const bldgMat = new THREE.MeshStandardMaterial({
                    color: color,
                    roughness: 0.6,
                    metalness: 0.2
                });
                const bldg = new THREE.Mesh(bldgGeo, bldgMat);
                bldg.position.set(sideX + (sideIdx === 0 ? -width / 2 : width / 2), height / 2, z);
                bldg.castShadow = true;
                bldg.receiveShadow = true;
                this.buildingGroup.add(bldg);

                const facesRoad = sideIdx === 0;
                const faceX = bldg.position.x + (facesRoad ? width / 2 + 0.035 : -width / 2 - 0.035);
                const faceRotation = facesRoad ? Math.PI / 2 : -Math.PI / 2;
                const columns = Math.max(2, Math.floor(depth / 4));
                for (let floor = 5; floor < height - 2; floor += 6) {
                    for (let column = 0; column < columns; column++) {
                        const window = new THREE.Object3D();
                        const offsetZ = -depth / 2 + depth * (column + 1) / (columns + 1);
                        window.position.set(faceX, floor, z + offsetZ);
                        window.rotation.y = faceRotation;
                        window.updateMatrix();
                        windowMatrices.push(window.matrix.clone());
                        const lit = Math.random() > 0.62;
                        windowColors.push(lit
                            ? (Math.random() > 0.35 ? 0xffd166 : 0x7dd3fc)
                            : 0x263244);
                    }
                }

                // Add glowing windows or neon billboards
                if (Math.random() > 0.3) {
                    this.addNeonSign(bldg, sideIdx === 0 ? 1 : -1, width, height, depth);
                }
            }
        });

        if (windowMatrices.length) {
            const windows = new THREE.InstancedMesh(
                new THREE.PlaneGeometry(1.25, 1.55),
                new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
                windowMatrices.length
            );
            windowMatrices.forEach((matrix, index) => {
                windows.setMatrixAt(index, matrix);
                windows.setColorAt(index, new THREE.Color(windowColors[index]));
            });
            windows.instanceMatrix.needsUpdate = true;
            windows.instanceColor.needsUpdate = true;
            windows.castShadow = false;
            windows.receiveShadow = false;
            this.staticWindowMesh = windows;
            this.buildingGroup.add(windows);
        }

        this.streetEnvironment.add(this.buildingGroup);
    }

    addNeonSign(building, normalDir, width, height, depth) {
        const signGeo = new THREE.PlaneGeometry(width * 0.7, 3);
        const neonPalette = [0x00f2fe, 0xff007f, 0x00ff87, 0xffaa00, 0x9d4edd];
        const neonColor = neonPalette[Math.floor(Math.random() * neonPalette.length)];
        
        const signMat = new THREE.MeshBasicMaterial({
            color: neonColor,
            side: THREE.DoubleSide
        });
        const sign = new THREE.Mesh(signGeo, signMat);
        sign.rotation.y = normalDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        sign.position.set(
            building.position.x + (normalDir * (width / 2 + 0.05)),
            Math.min(height * 0.35, 10),
            building.position.z
        );
        this.buildingGroup.add(sign);
    }

    createTrafficVehicle(color) {
        const vehicle = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 0.85, 4.2),
            new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.3 })
        );
        body.position.y = 0.65;
        body.castShadow = true;
        vehicle.add(body);

        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(1.55, 0.7, 2.25),
            new THREE.MeshStandardMaterial({ color: 0x172033, metalness: 0.35, roughness: 0.18 })
        );
        cabin.position.set(0, 1.35, -0.15);
        cabin.castShadow = true;
        vehicle.add(cabin);

        const glassMaterial = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
        [-1, 1].forEach(side => {
            const window = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), glassMaterial);
            window.position.set(side * 0.79, 1.42, -0.18);
            window.rotation.y = side * Math.PI / 2;
            vehicle.add(window);
        });

        const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
        [-1, 1].forEach(side => {
            [-1, 1].forEach(axle => {
                const wheel = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12),
                    wheelMaterial
                );
                wheel.position.set(side * 0.92, 0.38, axle * 1.25);
                wheel.rotation.z = Math.PI / 2;
                wheel.castShadow = true;
                vehicle.add(wheel);
            });
        });

        const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
        const tailLightMaterial = new THREE.MeshBasicMaterial({ color: 0x991b1b });
        [-0.62, 0.62].forEach(x => {
            const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.12), headlightMaterial);
            headlight.position.set(x, 0.72, -2.12);
            vehicle.add(headlight);

            const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.12), tailLightMaterial);
            tailLight.position.set(x, 0.72, 2.12);
            vehicle.add(tailLight);
        });

        vehicle.userData.tailLightMat = tailLightMaterial;
        vehicle.userData.headLightMat = headlightMaterial;
        return vehicle;
    }

    buildTrafficVehicles() {
        this.cars = [];
        const carPalette = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xe2e8f0, 0x0284c7];
        const lanes = [-6.5, -2.2, 2.2, 6.5];

        for (let i = 0; i < 14; i++) {
            const laneX = lanes[i % lanes.length];
            const direction = laneX > 0 ? -1 : 1;
            const car = this.createTrafficVehicle(carPalette[i % carPalette.length]);
            car.position.set(laneX, 0, 20 - i * 20);
            car.rotation.y = direction > 0 ? 0 : Math.PI;
            this.streetEnvironment.add(car);
            this.cars.push({
                mesh: car,
                speed: 15 + Math.random() * 18,
                laneX,
                direction
            });
        }
    }

    buildPlayerVehicle() {
        if (!this.scene || typeof THREE === 'undefined') return;

        // 3rd-person chase car model
        const car = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            metalness: 0.75,
            roughness: 0.22
        });
        const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 4.35), bodyMat);
        chassis.position.y = 0.62;
        chassis.castShadow = true;
        car.add(chassis);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 4.36), accentMat);
        stripe.position.set(0, 1.0, 0);
        car.add(stripe);

        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(1.52, 0.58, 2.05),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.15 })
        );
        cabin.position.set(0, 1.24, 0.15);
        cabin.castShadow = true;
        car.add(cabin);

        // Rear spoiler for arcade flair
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.32), bodyMat);
        spoiler.position.set(0, 1.18, 2.05);
        car.add(spoiler);

        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.85 });
        [-1, 1].forEach(side => {
            [-1, 1].forEach(axle => {
                const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), wheelMat);
                wheel.position.set(side * 0.94, 0.38, axle * 1.32);
                wheel.rotation.z = Math.PI / 2;
                car.add(wheel);
            });
        });

        this.playerBrakeMaterials = [];
        [-0.65, 0.65].forEach(x => {
            const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
            const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), tailMat);
            tail.position.set(x, 0.72, 2.18);
            car.add(tail);
            this.playerBrakeMaterials.push(tailMat);

            const head = new THREE.Mesh(
                new THREE.BoxGeometry(0.38, 0.14, 0.12),
                new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
            );
            head.position.set(x, 0.68, -2.18);
            car.add(head);
        });

        // Forward SpotLights for night / heavy rain visibility
        this.playerHeadlights = [];
        [-0.62, 0.62].forEach(x => {
            const spot = new THREE.SpotLight(0xe0f2fe, 0, 58, Math.PI / 5, 0.55, 1.2);
            spot.position.set(x, 0.75, -2.1);
            const target = new THREE.Object3D();
            target.position.set(x * 1.1, 0.1, -24);
            car.add(target);
            spot.target = target;
            car.add(spot);
            this.playerHeadlights.push(spot);
        });

        car.visible = false;
        this.playerVehicle = car;
        this.scene.add(car);

        // 1st-person Hood / Cockpit trim (shown in 'hood' mode while driving)
        const hoodGroup = new THREE.Group();
        const hoodMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.75, 0.08, 1.45),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.28 })
        );
        hoodMesh.position.set(0, -0.58, -1.45);
        hoodGroup.add(hoodMesh);

        const hoodAccent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 1.42), accentMat);
        hoodAccent.position.set(0, -0.535, -1.45);
        hoodGroup.add(hoodAccent);

        const dashRim = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 0.07, 0.12),
            new THREE.MeshBasicMaterial({ color: 0x0284c7 })
        );
        dashRim.position.set(0, -0.52, -0.78);
        hoodGroup.add(dashRim);

        hoodGroup.visible = false;
        this.playerHoodGroup = hoodGroup;
        this.scene.add(hoodGroup);
    }

    toggleCameraMode(mode = null) {
        this.cameraMode = mode || (this.cameraMode === 'hood' ? 'chase' : 'hood');
        this.updateHUD();
        return this.cameraMode;
    }

    buildWeatherParticles() {
        const rainCount = 1800;
        const rainGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(rainCount * 3);

        for (let i = 0; i < rainCount * 3; i += 3) {
            positions[i] = (Math.random() - 0.5) * 80;
            positions[i + 1] = Math.random() * 40;
            positions[i + 2] = (Math.random() - 0.5) * 160;
        }

        rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const rainMat = new THREE.PointsMaterial({
            color: 0x93c5fd,
            size: 0.18,
            transparent: true,
            opacity: 0.0
        });

        this.rainParticles = new THREE.Points(rainGeo, rainMat);
        this.scene.add(this.rainParticles);
    }

    setWeatherEffects(weatherId) {
        this.weatherCondition = weatherId || 'clear';
        if (!this.rainParticles || !this.scene) return;

        const isRain = weatherId === 'rain' || weatherId === 'heavy_rain';
        const isNight = weatherId === 'night';
        const isFog = weatherId === 'fog';
        const useHeadlights = isNight || weatherId === 'heavy_rain' || isFog;

        if (isRain) {
            this.rainParticles.material.opacity = weatherId === 'heavy_rain' ? 0.78 : 0.48;
            this.scene.background.setHex(weatherId === 'heavy_rain' ? 0x090e1a : 0x0f172a);
            this.scene.fog.color.setHex(weatherId === 'heavy_rain' ? 0x0b1220 : 0x111c2e);
            this.scene.fog.density = weatherId === 'heavy_rain' ? 0.024 : 0.012;
            this.ambientLight.color.setHex(0x718096);
            this.ambientLight.intensity = weatherId === 'heavy_rain' ? 0.35 : 0.45;
            this.sunLight.intensity = 0.45;
            if (this.roadMesh) {
                this.roadMesh.material.roughness = weatherId === 'heavy_rain' ? 0.1 : 0.18;
                this.roadMesh.material.metalness = 0.48;
                this.roadMesh.material.color.setHex(0x141820);
            }
            this.startRainSound();
        } else if (isFog) {
            this.rainParticles.material.opacity = 0.0;
            this.scene.background.setHex(0x334155);
            this.scene.fog.color.setHex(0x475569);
            this.scene.fog.density = 0.036;
            this.ambientLight.color.setHex(0x94a3b8);
            this.ambientLight.intensity = 0.55;
            this.sunLight.intensity = 0.6;
            if (this.roadMesh) {
                this.roadMesh.material.roughness = 0.65;
                this.roadMesh.material.metalness = 0.14;
                this.roadMesh.material.color.setHex(0x1f242d);
            }
            this.stopRainSound();
        } else if (isNight) {
            this.rainParticles.material.opacity = 0.0;
            this.scene.background.setHex(0x040711);
            this.scene.fog.color.setHex(0x070b18);
            this.scene.fog.density = 0.011;
            this.ambientLight.color.setHex(0x1e1b4b);
            this.ambientLight.intensity = 0.25;
            this.sunLight.intensity = 0.16;
            if (this.roadMesh) {
                this.roadMesh.material.roughness = 0.72;
                this.roadMesh.material.metalness = 0.16;
                this.roadMesh.material.color.setHex(0x181c24);
            }
            this.stopRainSound();
        } else {
            // Clear & Sunny
            this.rainParticles.material.opacity = 0.0;
            this.scene.background.setHex(0x0f1e36);
            this.scene.fog.color.setHex(0x142642);
            this.scene.fog.density = 0.0055;
            this.ambientLight.color.setHex(0xdde8ff);
            this.ambientLight.intensity = 0.78;
            this.sunLight.intensity = 1.3;
            if (this.roadMesh) {
                this.roadMesh.material.roughness = 0.8;
                this.roadMesh.material.metalness = 0.1;
                this.roadMesh.material.color.setHex(0x1f242d);
            }
            this.stopRainSound();
        }

        if (Array.isArray(this.playerHeadlights)) {
            const hlIntensity = isNight ? 3.2 : (useHeadlights ? 1.8 : 0);
            this.playerHeadlights.forEach(spot => {
                spot.intensity = hlIntensity;
            });
        }

        if (this.routeLampHeadMaterial) {
            this.routeLampHeadMaterial.color.setHex(useHeadlights || isRain ? 0xfef08a : 0xcbd5e1);
        }
        if (this.routeWindowMaterial) {
            this.routeWindowMaterial.color.setHex(isNight || weatherId === 'heavy_rain' ? 0xfde68a : 0x94a3b8);
        }
    }

    /**
     * Inspect a specific Tourist Hotspot or Food Venue in 3D
     */
    focusHotspot(hotspot) {
        if (!this.scene || typeof THREE === 'undefined') return;
        this.isDriving = false;
        this.arrivalReached = false;
        this.nearbyHotspot = null;
        if (this.playerVehicle) this.playerVehicle.visible = false;
        if (this.playerHoodGroup) this.playerHoodGroup.visible = false;
        this.activeHotspot = hotspot;
        const lang = window.i18n ? window.i18n.getLanguage() : 'en';
        const displayName = (window.APP_DATA && APP_DATA.getHotspotField)
            ? APP_DATA.getHotspotField(hotspot, 'name', lang)
            : hotspot.name;
        const displayCuisine = (window.APP_DATA && APP_DATA.getHotspotField)
            ? APP_DATA.getHotspotField(hotspot, 'cuisine', lang)
            : (hotspot.cuisine || '');
        this.currentStreetName = displayName;

        // Position camera directly in front of the venue
        this.camera.position.set(0, 1.8, -15);
        this.lon = -90;
        this.lat = 6;

        if (this.hotspotSign) {
            this.scene.remove(this.hotspotSign);
        }

        const bannerGroup = new THREE.Group();

        // Archway / Entrance Frame
        const isFood = hotspot.category === 'food' || hotspot.category === 'street_food' || hotspot.category === 'cafe';
        const frameGeo = new THREE.BoxGeometry(10.5, 5.2, 0.4);
        const frameMat = new THREE.MeshStandardMaterial({
            color: isFood ? 0xf97316 : 0x06b6d4,
            metalness: 0.8,
            roughness: 0.2
        });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(0, 4.5, -26);
        bannerGroup.add(frame);

        // Glowing marquee board with venue title & cuisine canvas texture
        const canvas = document.createElement('canvas');
        canvas.width = 768;
        canvas.height = 340;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = isFood ? '#431407' : '#083344';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = isFood ? '#fb923c' : '#22d3ee';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 46px Arial';
        let titleText = displayName || 'Hotspot';
        while (ctx.measureText(titleText).width > canvas.width - 60 && titleText.length > 8) {
            titleText = `${titleText.slice(0, -4)}...`;
        }
        ctx.fillText(titleText, canvas.width / 2, 130);

        ctx.fillStyle = isFood ? '#fed7aa' : '#a5f3fc';
        ctx.font = '28px Arial';
        let subText = displayCuisine || (hotspot.price ? `Price: ${hotspot.price}` : '');
        while (ctx.measureText(subText).width > canvas.width - 60 && subText.length > 8) {
            subText = `${subText.slice(0, -4)}...`;
        }
        ctx.fillText(subText, canvas.width / 2, 215);

        const glowGeo = new THREE.PlaneGeometry(9.6, 4.3);
        const glowMat = new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(canvas),
            side: THREE.DoubleSide
        });
        const glowBoard = new THREE.Mesh(glowGeo, glowMat);
        glowBoard.position.set(0, 4.5, -25.75);
        bannerGroup.add(glowBoard);

        // Spotlights pointing at the venue
        const spot = new THREE.SpotLight(0xffedd5, 2.5, 40, Math.PI / 4, 0.5);
        spot.position.set(0, 8, -18);
        spot.target = glowBoard;
        bannerGroup.add(spot);

        this.hotspotSign = bannerGroup;
        this.scene.add(bannerGroup);

        this.updateHUD();
        this.playTurnChime();
    }

    /**
     * First-person drive along route
     */
    createDrivePath(route) {
        if (!route) return [];

        // Prefer curved OSRM street geometry when available, keeping step street labels
        if (Array.isArray(route.geometryCoords) && route.geometryCoords.length >= 2) {
            const validCoords = route.geometryCoords.filter(
                c => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])
            );
            if (validCoords.length >= 2) {
                const firstCoords = validCoords[0];
                const referenceLat = firstCoords[0];
                const metersPerDegree = 111320;
                const longitudeScale = Math.cos(referenceLat * Math.PI / 180);
                const project = coords => ({
                    x: (coords[1] - firstCoords[1]) * metersPerDegree * longitudeScale,
                    z: -(coords[0] - referenceLat) * metersPerDegree
                });

                // Simplify polyline to avoid micro-segments (< 14m) while keeping turns smooth
                const simplified = [validCoords[0]];
                let lastProj = project(validCoords[0]);
                const maxPoints = 64;
                const minStepMeters = Math.max(14, validCoords.length > maxPoints ? 35 : 14);
                for (let i = 1; i < validCoords.length - 1; i++) {
                    const p = project(validCoords[i]);
                    if (Math.hypot(p.x - lastProj.x, p.z - lastProj.z) >= minStepMeters) {
                        simplified.push(validCoords[i]);
                        lastProj = p;
                    }
                }
                simplified.push(validCoords[validCoords.length - 1]);

                const steps = Array.isArray(route.path) ? route.path : [];
                const projectedSegments = [];
                let totalMeters = 0;
                for (let i = 0; i < simplified.length - 1; i++) {
                    const cFrom = simplified[i];
                    const cTo = simplified[i + 1];
                    const from = project(cFrom);
                    const to = project(cTo);
                    const distance = Math.hypot(to.x - from.x, to.z - from.z);
                    if (distance <= 0.1) continue;

                    const stepIdx = steps.length > 0
                        ? Math.min(steps.length - 1, Math.floor((i / Math.max(1, simplified.length - 1)) * steps.length))
                        : 0;
                    const street = (steps[stepIdx] && steps[stepIdx].street) || 'City Road';

                    projectedSegments.push({
                        from,
                        to,
                        distance,
                        street,
                        geoFrom: cFrom,
                        geoTo: cTo
                    });
                    totalMeters += distance;
                }

                if (projectedSegments.length > 0 && totalMeters > 0) {
                    const scale = 180 / totalMeters;
                    return projectedSegments.map(segment => ({
                        from: { x: segment.from.x * scale, z: segment.from.z * scale },
                        to: { x: segment.to.x * scale, z: segment.to.z * scale },
                        length: segment.distance * scale,
                        street: segment.street,
                        geoFrom: segment.geoFrom,
                        geoTo: segment.geoTo
                    }));
                }
            }
        }

        if (!Array.isArray(route.path) || route.path.length === 0) return [];

        const firstCoords = route.path[0].coordsFrom;
        if (!Array.isArray(firstCoords) || firstCoords.length < 2) return [];

        const referenceLat = firstCoords[0];
        const metersPerDegree = 111320;
        const longitudeScale = Math.cos(referenceLat * Math.PI / 180);
        const project = coords => ({
            x: (coords[1] - firstCoords[1]) * metersPerDegree * longitudeScale,
            z: -(coords[0] - referenceLat) * metersPerDegree
        });

        const projectedSegments = [];
        let totalMeters = 0;
        for (const step of route.path) {
            if (
                !Array.isArray(step.coordsFrom) || step.coordsFrom.length < 2 ||
                !Array.isArray(step.coordsTo) || step.coordsTo.length < 2 ||
                !step.coordsFrom.every(Number.isFinite) || !step.coordsTo.every(Number.isFinite)
            ) {
                return [];
            }

            const from = project(step.coordsFrom);
            const to = project(step.coordsTo);
            const distance = Math.hypot(to.x - from.x, to.z - from.z);
            projectedSegments.push({
                from,
                to,
                distance,
                street: step.street,
                geoFrom: step.coordsFrom,
                geoTo: step.coordsTo
            });
            totalMeters += distance;
        }

        if (totalMeters === 0) return [];

        const scale = 180 / totalMeters;
        return projectedSegments.map(segment => ({
            from: { x: segment.from.x * scale, z: segment.from.z * scale },
            to: { x: segment.to.x * scale, z: segment.to.z * scale },
            length: segment.distance * scale,
            street: segment.street,
            geoFrom: segment.geoFrom,
            geoTo: segment.geoTo
        }));
    }

    clearRouteEnvironment() {
        if (!this.routeEnvironment) return;

        this.scene.remove(this.routeEnvironment);
        const geometries = new Set();
        const routeMaterials = new Set();
        const textures = new Set();
        this.routeEnvironment.traverse(object => {
            if (!object.isMesh) return;
            geometries.add(object.geometry);
            const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
            objectMaterials.forEach(material => {
                if (material.map) textures.add(material.map);
                if (material !== this.roadMesh.material) routeMaterials.add(material);
            });
        });
        geometries.forEach(geometry => geometry.dispose());
        textures.forEach(texture => texture.dispose());
        routeMaterials.forEach(material => material.dispose());
        this.routeEnvironment = null;
        this.routeWindowMaterial = null;
        this.routeLampHeadMaterial = null;
        this.routeTraffic = [];
        this.routeHotspotsPlaced = [];
    }

    buildRouteEnvironment(path) {
        this.clearRouteEnvironment();
        const environment = new THREE.Group();
        const roadMaterial = this.roadMesh.material;
        const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x17231f, roughness: 1 });
        const markingMaterial = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const curbMaterial = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
        const sidewalkMaterial = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95 });
        const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
        const isNightLike = this.weatherCondition === 'night' || this.weatherCondition === 'heavy_rain' || this.weatherCondition === 'fog';
        this.routeLampHeadMaterial = new THREE.MeshBasicMaterial({ color: isNightLike || this.weatherCondition === 'rain' ? 0xfef08a : 0xcbd5e1 });
        this.routeWindowMaterial = new THREE.MeshBasicMaterial({
            color: (this.weatherCondition === 'night' || this.weatherCondition === 'heavy_rain') ? 0xfde68a : 0x94a3b8,
            side: THREE.DoubleSide
        });
        const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x783f18, roughness: 0.9 });
        const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
        const buildingColors = [0x1e293b, 0x0f172a, 0x1e1b4b, 0x111827, 0x312e81, 0x1e3a8a];

        // Collect transforms for InstancedMesh batching
        const dashMatrices = [];
        const trunkMatrices = [];
        const crownMatrices = [];
        const poleMatrices = [];
        const armMatrices = [];
        const lampHeadMatrices = [];
        const windowMatrices = [];
        const junctionDiscGeo = new THREE.CylinderGeometry(9.2, 9.2, 0.18, 16);
        const dummy = new THREE.Object3D();

        path.forEach((segment, index) => {
            const dx = segment.to.x - segment.from.x;
            const dz = segment.to.z - segment.from.z;
            if (segment.length <= 0) return;

            const directionX = dx / segment.length;
            const directionZ = dz / segment.length;
            const normalX = -directionZ;
            const normalZ = directionX;
            const rotation = Math.atan2(-dx, -dz);
            const middleX = (segment.from.x + segment.to.x) / 2;
            const middleZ = (segment.from.z + segment.to.z) / 2;

            const ground = new THREE.Mesh(
                new THREE.BoxGeometry(100, 0.12, segment.length + 2),
                groundMaterial
            );
            ground.position.set(middleX, -0.24, middleZ);
            ground.rotation.y = rotation;
            ground.receiveShadow = true;
            environment.add(ground);

            const road = new THREE.Mesh(
                new THREE.BoxGeometry(18, 0.18, segment.length + 1),
                roadMaterial
            );
            road.position.set(middleX, -0.09, middleZ);
            road.rotation.y = rotation;
            road.receiveShadow = true;
            environment.add(road);

            // Center double amber line + outer dashed lane dividers
            for (let distance = 4; distance < segment.length; distance += 9) {
                const centerX = segment.from.x + directionX * distance;
                const centerZ = segment.from.z + directionZ * distance;
                [-4.5, 0, 4.5].forEach(laneOffset => {
                    dummy.position.set(
                        centerX + Math.cos(rotation) * laneOffset,
                        0.02,
                        centerZ - Math.sin(rotation) * laneOffset
                    );
                    dummy.rotation.set(0, rotation, 0);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    dashMatrices.push(dummy.matrix.clone());
                });
            }

            [-1, 1].forEach(side => {
                const sidewalk = new THREE.Mesh(
                    new THREE.BoxGeometry(5, 0.12, segment.length + 1),
                    sidewalkMaterial
                );
                sidewalk.position.set(
                    middleX + normalX * side * 15.5,
                    -0.02,
                    middleZ + normalZ * side * 15.5
                );
                sidewalk.rotation.y = rotation;
                sidewalk.receiveShadow = true;
                environment.add(sidewalk);

                const curb = new THREE.Mesh(
                    new THREE.BoxGeometry(3, 0.35, segment.length + 1),
                    curbMaterial
                );
                curb.position.set(
                    middleX + normalX * side * 11,
                    0.175,
                    middleZ + normalZ * side * 11
                );
                curb.rotation.y = rotation;
                environment.add(curb);
            });

            for (let distance = 14; distance < segment.length - 6; distance += 28) {
                [-1, 1].forEach(side => {
                    const blockIdx = Math.floor(distance / 28);
                    const height = 18 + ((index + blockIdx + (side > 0 ? 1 : 0)) % 4) * 7;
                    const color = buildingColors[(index + blockIdx) % buildingColors.length];
                    const bx = segment.from.x + directionX * distance + normalX * side * 26;
                    const bz = segment.from.z + directionZ * distance + normalZ * side * 26;
                    this.addRouteBuilding(
                        environment,
                        bx,
                        bz,
                        height,
                        color,
                        rotation,
                        side,
                        (index + blockIdx) % 2 === 0,
                        index + blockIdx,
                        windowMatrices
                    );
                });
            }

            for (let distance = 12; distance < segment.length - 4; distance += 26) {
                [-1, 1].forEach(side => {
                    const lx = segment.from.x + directionX * distance + normalX * side * 18;
                    const lz = segment.from.z + directionZ * distance + normalZ * side * 18;
                    dummy.position.set(lx, 3, lz);
                    dummy.rotation.set(0, rotation, 0);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    poleMatrices.push(dummy.matrix.clone());

                    const armSign = side > 0 ? -1 : 1;
                    dummy.position.set(lx + normalX * side * armSign * 0.8, 5.9, lz + normalZ * side * armSign * 0.8);
                    dummy.rotation.set(0, rotation, 0);
                    dummy.updateMatrix();
                    armMatrices.push(dummy.matrix.clone());

                    dummy.position.set(lx + normalX * side * armSign * 1.6, 5.8, lz + normalZ * side * armSign * 1.6);
                    dummy.rotation.set(0, rotation, 0);
                    dummy.updateMatrix();
                    lampHeadMatrices.push(dummy.matrix.clone());
                });
            }

            for (let distance = 22; distance < segment.length - 6; distance += 38) {
                [-1, 1].forEach(side => {
                    const tx = segment.from.x + directionX * distance + normalX * side * 15.5;
                    const tz = segment.from.z + directionZ * distance + normalZ * side * 15.5;
                    dummy.position.set(tx, 1.4, tz);
                    dummy.rotation.set(0, rotation, 0);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    trunkMatrices.push(dummy.matrix.clone());

                    dummy.position.set(tx, 3.7, tz);
                    dummy.rotation.set(0, rotation, 0);
                    dummy.updateMatrix();
                    crownMatrices.push(dummy.matrix.clone());
                });
            }

            if (index === 0 || path[index - 1].street !== segment.street) {
                this.addRouteStreetSign(environment, segment, rotation, directionX, directionZ);
            }

            // Rounded junction cap so angled/curved OSRM turns never leave gaps
            const junction = new THREE.Mesh(junctionDiscGeo, roadMaterial);
            junction.position.set(segment.from.x, -0.085, segment.from.z);
            junction.receiveShadow = true;
            environment.add(junction);
        });

        // Final endpoint cap
        if (path.length > 0) {
            const lastSeg = path[path.length - 1];
            const endJunction = new THREE.Mesh(junctionDiscGeo, roadMaterial);
            endJunction.position.set(lastSeg.to.x, -0.085, lastSeg.to.z);
            endJunction.receiveShadow = true;
            environment.add(endJunction);
        }

        const addInstancedBatch = (geo, mat, matrices, castShadow = false) => {
            if (!matrices.length) return null;
            const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
            matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
            inst.instanceMatrix.needsUpdate = true;
            inst.castShadow = castShadow;
            inst.receiveShadow = false;
            environment.add(inst);
            return inst;
        };

        addInstancedBatch(new THREE.BoxGeometry(0.25, 0.035, 3.5), markingMaterial, dashMatrices);
        addInstancedBatch(new THREE.CylinderGeometry(0.18, 0.25, 2.8, 8), trunkMaterial, trunkMatrices);
        addInstancedBatch(new THREE.SphereGeometry(1.7, 10, 8), crownMaterial, crownMatrices, true);
        addInstancedBatch(new THREE.CylinderGeometry(0.08, 0.12, 6, 8), poleMaterial, poleMatrices);
        addInstancedBatch(new THREE.BoxGeometry(1.8, 0.08, 0.08), poleMaterial, armMatrices);
        addInstancedBatch(new THREE.BoxGeometry(0.4, 0.12, 0.25), this.routeLampHeadMaterial, lampHeadMatrices);
        addInstancedBatch(new THREE.PlaneGeometry(1.25, 1.45), this.routeWindowMaterial, windowMatrices);

        this.addRouteTraffic(environment, this.activeRouteObj);
        this.addRouteHotspotSignposts(environment, path, this.routeHotspots);
        this.routeEnvironment = environment;
        this.scene.add(environment);
    }

    addRouteBuilding(parent, x, z, height, color, rotation, side, hasStorefront, seedIndex = 0, windowMatrices = null) {
        const building = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(10, height, 14),
            new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.15 })
        );
        body.position.y = height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        building.add(body);

        if (Array.isArray(windowMatrices)) {
            const winDummy = new THREE.Object3D();
            const parentGroup = new THREE.Object3D();
            parentGroup.position.set(x, 0, z);
            parentGroup.rotation.y = rotation;
            parentGroup.updateMatrixWorld(true);
            for (let floor = 4; floor < height - 2; floor += 5) {
                [-4, 0, 4].forEach(frontage => {
                    winDummy.position.set(-side * 5.06, floor, frontage);
                    winDummy.rotation.set(0, -side * Math.PI / 2, 0);
                    winDummy.updateMatrix();
                    const worldMat = new THREE.Matrix4().multiplyMatrices(parentGroup.matrixWorld, winDummy.matrix);
                    windowMatrices.push(worldMat);
                });
            }
        } else {
            const windowMaterial = this.routeWindowMaterial || new THREE.MeshBasicMaterial({
                color: 0xfde68a,
                side: THREE.DoubleSide
            });
            for (let floor = 4; floor < height - 2; floor += 5) {
                [-4, 0, 4].forEach(frontage => {
                    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.45), windowMaterial);
                    win.position.set(-side * 5.06, floor, frontage);
                    win.rotation.y = -side * Math.PI / 2;
                    building.add(win);
                });
            }
        }

        if (hasStorefront) {
            const awningPalette = [0x06b6d4, 0xf97316, 0xd946ef, 0x22c55e];
            const awning = new THREE.Mesh(
                new THREE.PlaneGeometry(4.5, 1.1),
                new THREE.MeshBasicMaterial({
                    color: awningPalette[Math.abs(seedIndex) % awningPalette.length],
                    side: THREE.DoubleSide
                })
            );
            awning.position.set(-side * 5.07, 3.3, 0);
            awning.rotation.y = -side * Math.PI / 2;
            building.add(awning);
        }

        building.position.set(x, 0, z);
        building.rotation.y = rotation;
        parent.add(building);
    }

    getDrivePathPosition(distance, laneOffset = 0, direction = 1) {
        if (this.drivePathLength === 0 || this.routeCoords.length === 0) return null;

        let distanceRemaining = ((distance % this.drivePathLength) + this.drivePathLength) % this.drivePathLength;
        let segmentIndex = 0;
        while (
            segmentIndex < this.routeCoords.length - 1 &&
            distanceRemaining > this.routeCoords[segmentIndex].length
        ) {
            distanceRemaining -= this.routeCoords[segmentIndex].length;
            segmentIndex++;
        }

        const segment = this.routeCoords[segmentIndex];
        const progress = segment.length === 0 ? 1 : Math.min(distanceRemaining / segment.length, 1);
        const dx = segment.to.x - segment.from.x;
        const dz = segment.to.z - segment.from.z;
        const normalX = segment.length === 0 ? 0 : -dz / segment.length;
        const normalZ = segment.length === 0 ? 0 : dx / segment.length;
        return {
            x: segment.from.x + dx * progress + normalX * laneOffset,
            z: segment.from.z + dz * progress + normalZ * laneOffset,
            rotation: Math.atan2(-dx, -dz) + (direction < 0 ? Math.PI : 0),
            segmentIndex,
            street: segment.street
        };
    }

    getDriveHeading(segment) {
        if (!segment || !segment.from || !segment.to) return 0;
        return Math.atan2(
            segment.to.z - segment.from.z,
            segment.to.x - segment.from.x
        ) * 180 / Math.PI;
    }

    addRouteTraffic(parent, route = null) {
        const isJammed = route && Number.isFinite(route.jammedSegmentsCount) && route.jammedSegmentsCount > 0;
        const jammedCount = route && Number.isFinite(route.jammedSegmentsCount) ? route.jammedSegmentsCount : 0;
        const speedFactor = route && Number.isFinite(route.avgSpeed)
            ? Math.max(0.42, Math.min(1.5, route.avgSpeed / 40))
            : 1;

        const baseTraffic = [
            { id: 'npc_1', distance: this.drivePathLength * 0.16, laneOffset: -2.5, direction: 1, speed: 5.5 * speedFactor, color: 0xef4444 },
            { id: 'npc_2', distance: this.drivePathLength * 0.39, laneOffset: 2.5, direction: -1, speed: 4.5 * speedFactor, color: 0x3b82f6 },
            { id: 'npc_3', distance: this.drivePathLength * 0.67, laneOffset: -6.2, direction: 1, speed: 6.2 * speedFactor, color: 0xf59e0b },
            { id: 'npc_4', distance: this.drivePathLength * 0.88, laneOffset: 6.2, direction: -1, speed: 5.2 * speedFactor, color: 0xe2e8f0 }
        ];

        if (isJammed || jammedCount > 0) {
            baseTraffic.push(
                { id: 'npc_5', distance: this.drivePathLength * 0.25, laneOffset: -2.5, direction: 1, speed: 3.0 * speedFactor, color: 0x10b981 },
                { id: 'npc_6', distance: this.drivePathLength * 0.52, laneOffset: -6.2, direction: 1, speed: 3.4 * speedFactor, color: 0xa855f7 },
                { id: 'npc_7', distance: this.drivePathLength * 0.74, laneOffset: 2.5, direction: -1, speed: 3.2 * speedFactor, color: 0x38bdf8 }
            );
        }

        this.routeTraffic = baseTraffic.map(vehicle => {
            const mesh = this.createTrafficVehicle(vehicle.color);
            const position = this.getDrivePathPosition(vehicle.distance, vehicle.laneOffset, vehicle.direction);
            mesh.position.set(position.x, 0, position.z);
            mesh.rotation.y = position.rotation;
            parent.add(mesh);
            return { ...vehicle, baseSpeed: vehicle.speed, mesh };
        });
    }

    addRouteHotspotSignposts(parent, path, hotspots = []) {
        this.routeHotspotsPlaced = [];
        if (!Array.isArray(hotspots) || hotspots.length === 0 || !Array.isArray(path) || path.length === 0) {
            return;
        }
        const placedIds = new Set();
        const lang = window.i18n ? window.i18n.getLanguage() : 'en';

        // Precompute cumulative distance at start of each path segment
        const segStarts = [];
        let acc = 0;
        for (const seg of path) {
            segStarts.push(acc);
            acc += seg.length || 0;
        }

        hotspots.slice(0, 8).forEach(spot => {
            if (!spot || placedIds.has(spot.id) || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return;

            // Find closest segment midpoint in geo coordinates
            let bestIdx = 0;
            let bestDist = Infinity;
            path.forEach((seg, idx) => {
                if (!seg.geoFrom || !seg.geoTo) return;
                const midLat = (seg.geoFrom[0] + seg.geoTo[0]) / 2;
                const midLng = (seg.geoFrom[1] + seg.geoTo[1]) / 2;
                const dist = Math.hypot(spot.lat - midLat, spot.lng - midLng);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = idx;
                }
            });

            if (bestDist > 0.035) return; // Only place spots reasonably near the route (~3.5km)
            placedIds.add(spot.id);

            const seg = path[bestIdx];
            if (!seg || seg.length <= 0) return;
            const dx = (seg.to.x - seg.from.x) / seg.length;
            const dz = (seg.to.z - seg.from.z) / seg.length;
            const nx = -dz;
            const nz = dx;
            const side = placedIds.size % 2 === 0 ? 1 : -1;
            const along = seg.length * 0.55;
            const px = seg.from.x + dx * along + nx * side * 14.5;
            const pz = seg.from.z + dz * along + nz * side * 14.5;
            const rot = Math.atan2(-dx, -dz);

            this.routeHotspotsPlaced.push({
                spot,
                x: px,
                z: pz,
                routeDistance: (segStarts[bestIdx] || 0) + along
            });

            const isFood = spot.category === 'food' || spot.category === 'street_food' || spot.category === 'cafe';
            const post = new THREE.Mesh(
                new THREE.CylinderGeometry(0.14, 0.16, 4.6, 8),
                new THREE.MeshStandardMaterial({ color: isFood ? 0xf97316 : 0x06b6d4, metalness: 0.7 })
            );
            post.position.set(px, 2.3, pz);
            parent.add(post);

            const canvas = document.createElement('canvas');
            canvas.width = 384;
            canvas.height = 96;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = isFood ? '#9a3412' : '#0e7490';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 5;
            ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = 'bold 30px Arial';
            let label = (window.APP_DATA && APP_DATA.getHotspotField)
                ? APP_DATA.getHotspotField(spot, 'name', lang)
                : spot.name;
            const prefix = isFood ? '🍜 ' : '🏛️ ';
            label = `${prefix}${label || 'Hotspot'}`;
            while (ctx.measureText(label).width > canvas.width - 24 && label.length > 6) {
                label = `${label.slice(0, -4)}...`;
            }
            ctx.fillText(label, canvas.width / 2, canvas.height / 2);

            const board = new THREE.Mesh(
                new THREE.PlaneGeometry(5.6, 1.4),
                new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide })
            );
            board.position.set(px, 5.2, pz);
            board.rotation.y = rot;
            parent.add(board);
        });
    }

    updateRouteTraffic(deltaSeconds) {
        if (!Array.isArray(this.routeTraffic) || this.routeTraffic.length === 0) return;

        const pathLen = this.drivePathLength || 180;
        const playerDist = pathLen * (this.driveProgress || 0);
        const playerLane = Number.isFinite(this.playerLaneOffset) ? this.playerLaneOffset : 0;

        this.routeTraffic.forEach(vehicle => {
            const baseSpeed = Number.isFinite(vehicle.baseSpeed) ? vehicle.baseSpeed : vehicle.speed;
            let effectiveSpeed = baseSpeed;
            let isBraking = false;

            // Keep safe spacing behind slower traffic or player in the same lane
            if (this.routeTraffic.length > 1) {
                this.routeTraffic.forEach(other => {
                    if (other === vehicle || other.direction !== vehicle.direction) return;
                    if (Math.abs((other.laneOffset || 0) - (vehicle.laneOffset || 0)) > 1.5) return;
                    const gap = vehicle.direction > 0
                        ? ((other.distance - vehicle.distance) % pathLen + pathLen) % pathLen
                        : ((vehicle.distance - other.distance) % pathLen + pathLen) % pathLen;
                    if (gap > 0.2 && gap < 11) {
                        const otherSpd = Number.isFinite(other.speed) ? other.speed : baseSpeed;
                        if (otherSpd < effectiveSpeed) {
                            effectiveSpeed = Math.max(1.5, otherSpd * 0.92);
                            isBraking = true;
                        }
                    }
                });

                // Yield slightly when player honks right behind same-direction car
                if (vehicle.direction > 0 && this.hornFlashUntil && performance.now() < this.hornFlashUntil) {
                    const pGap = ((vehicle.distance - playerDist) % pathLen + pathLen) % pathLen;
                    if (pGap > 0 && pGap < 15 && Math.abs(vehicle.laneOffset - playerLane) < 2) {
                        isBraking = true;
                    }
                }
            }

            vehicle.speed = effectiveSpeed;
            vehicle.distance += effectiveSpeed * vehicle.direction * deltaSeconds;
            if (vehicle.mesh && vehicle.mesh.userData && vehicle.mesh.userData.tailLightMat) {
                vehicle.mesh.userData.tailLightMat.color.setHex(isBraking ? 0xff1e38 : 0x991b1b);
            }

            const position = this.getDrivePathPosition(
                vehicle.distance,
                vehicle.laneOffset,
                vehicle.direction
            );
            if (!position) return;
            vehicle.mesh.position.set(position.x, 0, position.z);
            vehicle.mesh.rotation.y = position.rotation;
        });
    }

    addRouteStreetSign(parent, segment, rotation, directionX, directionZ) {
        const signDistance = Math.min(8, segment.length * 0.4);
        const signX = segment.from.x + directionX * signDistance;
        const signZ = segment.from.z + directionZ * signDistance;
        const signGroup = new THREE.Group();
        const postMaterial = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 });

        [-10, 10].forEach(side => {
            const post = new THREE.Mesh(
                new THREE.CylinderGeometry(0.18, 0.18, 7, 8),
                postMaterial
            );
            post.position.set(signX + Math.cos(rotation) * side, 3.5, signZ - Math.sin(rotation) * side);
            signGroup.add(post);
        });

        const crossbar = new THREE.Mesh(
            new THREE.BoxGeometry(20, 0.3, 0.3),
            postMaterial
        );
        crossbar.position.set(signX, 7, signZ);
        crossbar.rotation.y = rotation;
        signGroup.add(crossbar);

        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 96;
        const context = canvas.getContext('2d');
        context.fillStyle = '#15803d';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.strokeStyle = '#f8fafc';
        context.lineWidth = 6;
        context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
        context.fillStyle = '#ffffff';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = 'bold 48px Arial';
        let label = segment.street || 'City Road';
        while (context.measureText(label).width > canvas.width - 36 && label.length > 8) {
            label = `${label.slice(0, -4)}...`;
        }
        context.fillText(label, canvas.width / 2, canvas.height / 2);

        const sign = new THREE.Mesh(
            new THREE.PlaneGeometry(9, 1.7),
            new THREE.MeshBasicMaterial({
                map: new THREE.CanvasTexture(canvas),
                side: THREE.DoubleSide
            })
        );
        sign.position.set(signX + directionX * 0.1, 6, signZ - directionZ * 0.1);
        sign.rotation.y = rotation;
        signGroup.add(sign);
        parent.add(signGroup);
    }

    startCruiseDrive(route, hotspots = []) {
        if (!route || !route.path || route.path.length === 0) return;
        const drivePath = this.createDrivePath(route);
        if (drivePath.length === 0) return;

        this.activeHotspot = null;
        this.activeRouteObj = route;
        this.routeHotspots = Array.isArray(hotspots) ? hotspots : [];
        this.routeCoords = drivePath;
        this.drivePathLength = drivePath.reduce((total, segment) => total + segment.length, 0);
        this.buildRouteEnvironment(drivePath);
        if (this.streetEnvironment) this.streetEnvironment.visible = false;
        this.isDriving = true;
        this.stopAtDestination = true;
        this.arrivalReached = false;
        this.trafficBlocked = false;
        this.overtakeCount = 0;
        this.passedVehicleIds = new Set();
        this.nearbyHotspot = null;
        this.playerLaneOffset = -2.5;
        this.playerTargetLane = -2.5;
        this.cameraRoll = 0;
        this.driveProgress = 0;
        this.driveSegmentIndex = -1;
        this.lastTickSegmentIndex = -1;
        this.camera.position.set(drivePath[0].from.x, 1.8, drivePath[0].from.z);
        this.currentStreetName = drivePath[0].street;
        this.driveHeading = this.getDriveHeading(drivePath[0]);
        this.driveHeadingTarget = this.driveHeading;
        this.driveLookOffset = 0;
        this.lon = this.driveHeading;
        this.lat = this.cameraMode === 'chase' ? -6 : 0;
        this.updateHUD();
        this.startEngineAudio();
    }

    getActiveGeoCoords(cityId = 'kuala_lumpur') {
        if (this.activeHotspot && Number.isFinite(this.activeHotspot.lat) && Number.isFinite(this.activeHotspot.lng)) {
            return { lat: this.activeHotspot.lat, lng: this.activeHotspot.lng };
        }
        if (this.routeCoords.length > 0 && this.drivePathLength > 0) {
            const pos = this.getDrivePathPosition(this.drivePathLength * this.driveProgress);
            const seg = pos ? this.routeCoords[pos.segmentIndex] : this.routeCoords[0];
            if (seg && seg.geoFrom && seg.geoTo) {
                return {
                    lat: (seg.geoFrom[0] + seg.geoTo[0]) / 2,
                    lng: (seg.geoFrom[1] + seg.geoTo[1]) / 2
                };
            }
        }
        const city = window.APP_DATA && APP_DATA.cities[cityId];
        if (city && Array.isArray(city.coords)) {
            return { lat: city.coords[0], lng: city.coords[1] };
        }
        return { lat: 3.1492, lng: 101.7130 };
    }

    stopCruiseDrive() {
        this.isDriving = false;
        this.arrivalReached = false;
        this.trafficBlocked = false;
        this.nearbyHotspot = null;
        if (this.playerVehicle) this.playerVehicle.visible = false;
        if (this.playerHoodGroup) this.playerHoodGroup.visible = false;
        this.cameraRoll = 0;
        this.fov = 75;
        if (this.camera) {
            this.camera.fov = this.fov;
            this.camera.updateProjectionMatrix();
        }
        this.clearRouteEnvironment();
        if (this.streetEnvironment) this.streetEnvironment.visible = true;
        if (this.rainParticles) this.rainParticles.position.set(0, 0, 0);
        this.updateHUD();
        this.stopEngineAudio();
    }

    setDriveSpeed(multiplier) {
        this.driveSpeed = Math.max(0.35, Math.min(4.0, multiplier));
        this.updateEngineAudioRpm(this.computeEffectiveKmh());
        this.updateHUD();
    }

    computeEffectiveKmh() {
        if (!this.isDriving) return this.activeHotspot ? 0 : 5;
        const base = (this.activeRouteObj && Number.isFinite(this.activeRouteObj.avgSpeed))
            ? this.activeRouteObj.avgSpeed
            : 48;
        let mult = this.driveSpeed;
        if (this.weatherCondition === 'heavy_rain') mult *= 0.72;
        else if (this.weatherCondition === 'rain' || this.weatherCondition === 'fog') mult *= 0.85;
        if (this.trafficBlocked) mult *= 0.55;
        return Math.max(8, Math.round(base * mult));
    }

    startAnimationLoop() {
        if (!this.renderer || this.animationFrameId !== null) return;
        this.lastFrameTimestamp = null;
        this.animationFrameId = requestAnimationFrame(this.animate);
    }

    stopAnimationLoop() {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        this.lastFrameTimestamp = null;
    }

    /**
     * Web Audio API Synthesizer (Engine purr, turn chime, rain ambience)
     */
    initAudio() {
        if (!this.audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.audioCtx = new AudioContext();
            }
        }
    }

    startEngineAudio() {
        if (this.isMuted) return;
        this.initAudio();
        if (!this.audioCtx) return;

        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }

        if (!this.engineOsc) {
            this.engineOsc = this.audioCtx.createOscillator();
            this.engineGain = this.audioCtx.createGain();
            this.engineOsc.type = 'sawtooth';
            this.engineOsc.frequency.setValueAtTime(65 * this.driveSpeed, this.audioCtx.currentTime);
            this.engineGain.gain.setValueAtTime(0.035, this.audioCtx.currentTime);

            // Low-pass filter for realistic engine muffled rumble
            const filter = this.audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(210, this.audioCtx.currentTime);
            this.engineFilter = filter;

            this.engineOsc.connect(filter);
            filter.connect(this.engineGain);
            this.engineGain.connect(this.audioCtx.destination);
            this.engineOsc.start();
        }
    }

    updateEngineAudioRpm(kmh = 48) {
        if (!this.engineOsc || !this.audioCtx || this.isMuted) return;
        // Simulated 4-speed automatic gearbox RPM sawtooth
        const speedNorm = Math.max(0, Math.min(200, kmh));
        const gearBracket = speedNorm < 35 ? 1 : (speedNorm < 70 ? 2 : (speedNorm < 115 ? 3 : 4));
        const gearFloor = [0, 0, 35, 70, 115][gearBracket];
        const gearSpan = [1, 35, 35, 45, 85][gearBracket];
        const gearRatio = Math.min(1, Math.max(0.15, (speedNorm - gearFloor) / gearSpan));
        const rpmFreq = 46 + gearRatio * 78;
        this.currentGear = gearBracket;

        const t = this.audioCtx.currentTime;
        this.engineOsc.frequency.setTargetAtTime(rpmFreq, t, 0.08);
        if (this.engineFilter) {
            this.engineFilter.frequency.setTargetAtTime(160 + gearRatio * 240, t, 0.1);
        }
    }

    stopEngineAudio() {
        if (this.engineOsc) {
            try {
                this.engineOsc.stop();
                this.engineOsc.disconnect();
            } catch (e) {}
            this.engineOsc = null;
            this.engineFilter = null;
        }
    }

    playHorn() {
        this.hornFlashUntil = performance.now() + 650;
        if (this.isMuted) return;
        this.initAudio();
        if (!this.audioCtx) return;
        if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

        const t = this.audioCtx.currentTime;
        [410, 515].forEach(freq => {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.06, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start(t);
            osc.stop(t + 0.25);
        });
    }

    playPassWhoosh() {
        if (this.isMuted) return;
        this.initAudio();
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.22);
        gain.gain.setValueAtTime(0.045, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
    }

    playTurnTick() {
        if (this.isMuted) return;
        this.initAudio();
        if (!this.audioCtx) return;
        const t = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, t);
        gain.gain.setValueAtTime(0.02, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.04);
    }

    playTurnChime() {
        if (this.isMuted) return;
        this.initAudio();
        if (!this.audioCtx) return;

        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, this.audioCtx.currentTime); // A5
        osc.frequency.exponentialRampToValueAtTime(1320, this.audioCtx.currentTime + 0.15); // E6

        gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.35);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.35);
    }

    startRainSound() {
        if (this.isMuted || this.rainGain) return;
        this.initAudio();
        if (!this.audioCtx) return;

        const bufferSize = this.audioCtx.sampleRate * 2;
        const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            data[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = data[i];
            data[i] *= 0.15;
        }

        const noise = this.audioCtx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        this.rainGain = this.audioCtx.createGain();
        this.rainGain.gain.setValueAtTime(0.03, this.audioCtx.currentTime);

        noise.connect(this.rainGain);
        this.rainGain.connect(this.audioCtx.destination);
        noise.start();
        this.rainNoise = noise;
    }

    stopRainSound() {
        if (this.rainNoise) {
            try {
                this.rainNoise.stop();
                this.rainNoise.disconnect();
            } catch (e) {}
            this.rainNoise = null;
            this.rainGain = null;
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.stopEngineAudio();
            this.stopRainSound();
        } else if (this.isDriving) {
            this.startEngineAudio();
        }
        return this.isMuted;
    }

    setupEventListeners() {
        const dom = this.renderer.domElement;

        dom.addEventListener('pointerdown', (e) => {
            this.isUserInteracting = true;
            this.onPointerDownPointerX = e.clientX;
            this.onPointerDownPointerY = e.clientY;
            this.onPointerDownLon = this.lon;
            this.onPointerDownLat = this.lat;
        });

        window.addEventListener('pointermove', (e) => {
            if (!this.isUserInteracting) return;
            this.lon = (this.onPointerDownPointerX - e.clientX) * 0.18 + this.onPointerDownLon;
            this.lat = (e.clientY - this.onPointerDownPointerY) * 0.18 + this.onPointerDownLat;
            if (this.isDriving) {
                this.driveLookOffset = this.lon - this.driveHeading;
            }
        });

        window.addEventListener('pointerup', () => {
            this.isUserInteracting = false;
        });

        dom.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.fov = Math.max(30, Math.min(100, this.fov + e.deltaY * 0.05));
            this.camera.fov = this.fov;
            this.camera.updateProjectionMatrix();
        }, { passive: false });

        window.addEventListener('keydown', (e) => {
            const modal = document.getElementById('streetview-modal');
            const arcadeEl = document.getElementById('streetview-canvas-container');
            if (!modal || !modal.classList.contains('open')) return;
            if (arcadeEl && arcadeEl.style.display === 'none') return;
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            const k = e.key.toLowerCase();
            this.keysPressed.add(k);
            if (e.code === 'Space') {
                e.preventDefault();
                const playBtn = document.getElementById('btn-drive-play');
                if (playBtn) playBtn.click();
            } else if (e.key === 'ArrowUp' || k === 'w') {
                const next = Math.min(4.0, Math.round((this.driveSpeed + 0.5) * 10) / 10);
                this.setDriveSpeed(next);
            } else if (e.key === 'ArrowDown' || k === 's') {
                const next = Math.max(0.5, Math.round((this.driveSpeed - 0.5) * 10) / 10);
                this.setDriveSpeed(next);
            } else if (k === 'c') {
                this.toggleCameraMode();
            } else if (k === 'h') {
                this.playHorn();
            } else if (k === 'r') {
                this.driveLookOffset = 0;
                this.lat = this.cameraMode === 'chase' ? -6 : 0;
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keysPressed.delete(e.key.toLowerCase());
        });
    }

    onWindowResize() {
        if (!this.container || !this.renderer || !this.camera) return;
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        if (width <= 0 || height <= 0) return;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    steerLane(delta) {
        if (!Number.isFinite(this.playerTargetLane)) this.playerTargetLane = -2.5;
        this.playerTargetLane = Math.max(-6.6, Math.min(6.6, this.playerTargetLane + delta));
        return this.playerTargetLane;
    }

    getNextTurnInfo() {
        if (!Array.isArray(this.routeCoords) || this.routeCoords.length === 0 || !this.drivePathLength) {
            return null;
        }
        const curDist = this.drivePathLength * (this.driveProgress || 0);
        let acc = 0;
        let currentIdx = 0;
        for (let i = 0; i < this.routeCoords.length; i++) {
            const len = this.routeCoords[i].length || 0;
            if (acc + len >= curDist || i === this.routeCoords.length - 1) {
                currentIdx = i;
                break;
            }
            acc += len;
        }

        const curStreet = this.routeCoords[currentIdx].street;
        let nextDist = acc + (this.routeCoords[currentIdx].length || 0);
        for (let j = currentIdx + 1; j < this.routeCoords.length; j++) {
            if (this.routeCoords[j].street && this.routeCoords[j].street !== curStreet) {
                const remainNorm = Math.max(0, nextDist - curDist);
                const totalKm = (this.activeRouteObj && Number.isFinite(this.activeRouteObj.distanceKm))
                    ? this.activeRouteObj.distanceKm
                    : 6.0;
                const meters = Math.max(20, Math.round((remainNorm / this.drivePathLength) * totalKm * 1000));
                return { street: this.routeCoords[j].street, meters };
            }
            nextDist += this.routeCoords[j].length || 0;
        }
        const remainNorm = Math.max(0, this.drivePathLength - curDist);
        const totalKm = (this.activeRouteObj && Number.isFinite(this.activeRouteObj.distanceKm))
            ? this.activeRouteObj.distanceKm
            : 6.0;
        return {
            street: curStreet,
            meters: Math.max(0, Math.round((remainNorm / this.drivePathLength) * totalKm * 1000)),
            isFinal: true
        };
    }

    updateHUD() {
        const hudStreet = document.getElementById('hud-street-name');
        const hudSpeed = document.getElementById('hud-current-speed');
        const hudStatus = document.getElementById('hud-cruise-status');

        if (hudStreet) hudStreet.textContent = this.currentStreetName;
        const speed = this.computeEffectiveKmh();
        if (hudSpeed) {
            hudSpeed.textContent = window.i18n ? window.i18n.t('dyn.speed', { count: speed }) : `${speed} km/h`;
        }
        const driveSpeedBtn = document.getElementById('btn-drive-speed');
        if (driveSpeedBtn) {
            driveSpeedBtn.textContent = window.i18n
                ? window.i18n.t('dyn.speed_mult', { speed: this.driveSpeed.toFixed(1) })
                : `${this.driveSpeed.toFixed(1)}x Speed`;
        }
        const camBtn = document.getElementById('btn-drive-camera');
        if (camBtn) {
            const key = this.cameraMode === 'chase' ? 'hud.cam_chase' : 'hud.cam_hood';
            camBtn.textContent = window.i18n
                ? window.i18n.t(key)
                : (this.cameraMode === 'chase' ? '🏎️ Chase Cam' : '🚘 Hood Cam');
        }
        if (hudStatus) {
            if (this.arrivalReached) {
                hudStatus.textContent = window.i18n ? window.i18n.t('hud.arrived_status') : 'Destination Reached';
            } else if (this.trafficBlocked && this.isDriving) {
                hudStatus.textContent = window.i18n ? window.i18n.t('hud.traffic_ahead') : '⚠️ Traffic Ahead — A/D Overtake';
            } else {
                hudStatus.textContent = window.i18n ? (
                    this.isDriving ? window.i18n.t('dyn.cruise_active') :
                    (this.activeHotspot ? window.i18n.t('dyn.hotspot_mode') : window.i18n.t('dyn.pan_mode'))
                ) : (this.isDriving ? 'Cruise Drive Active' : (this.activeHotspot ? 'Hotspot 3D View' : '360° Pan Mode'));
            }
        }

        // Next turn + Overtake telemetry banner
        const turnBanner = document.getElementById('hud-turn-banner');
        if (turnBanner) {
            const turnInfo = this.getNextTurnInfo();
            if (this.isDriving && turnInfo) {
                turnBanner.style.display = 'flex';
                const nextTurnEl = document.getElementById('hud-next-turn-text');
                const overtakesEl = document.getElementById('hud-overtake-badge');
                const progFill = document.getElementById('hud-progress-fill');
                if (nextTurnEl) {
                    const labelKey = turnInfo.isFinal ? 'hud.dest_ahead' : 'hud.next_turn';
                    nextTurnEl.textContent = window.i18n
                        ? window.i18n.t(labelKey, { street: turnInfo.street, meters: turnInfo.meters })
                        : (turnInfo.isFinal ? `🏁 ${turnInfo.meters}m to Destination` : `↱ ${turnInfo.street} • ${turnInfo.meters}m`);
                }
                if (overtakesEl) {
                    overtakesEl.textContent = window.i18n
                        ? window.i18n.t('hud.overtakes', { count: this.overtakeCount || 0 })
                        : `⚡ ${this.overtakeCount || 0} Passes`;
                }
                if (progFill) {
                    progFill.style.width = `${Math.round((this.driveProgress || 0) * 100)}%`;
                }
            } else {
                turnBanner.style.display = 'none';
            }
        }

        // Passing nearby hotspot prompt
        const spotPrompt = document.getElementById('hud-nearby-spot');
        if (spotPrompt) {
            if (this.isDriving && this.nearbyHotspot) {
                const lang = window.i18n ? window.i18n.getLanguage() : 'en';
                const spotName = (window.APP_DATA && APP_DATA.getHotspotField)
                    ? APP_DATA.getHotspotField(this.nearbyHotspot, 'name', lang)
                    : this.nearbyHotspot.name;
                const spotNameEl = document.getElementById('hud-nearby-spot-name');
                if (spotNameEl) spotNameEl.textContent = spotName;
                spotPrompt.style.display = 'flex';
            } else {
                spotPrompt.style.display = 'none';
            }
        }

        // Destination arrival card
        const arrivalCard = document.getElementById('hud-arrival-card');
        if (arrivalCard) {
            arrivalCard.style.display = this.arrivalReached ? 'flex' : 'none';
        }

        this.drawMinimap();
    }

    drawMinimap() {
        const canvas = document.getElementById('hud-minimap-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        ctx.clearRect(0, 0, w, h);

        // Dark radar background
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(0, 0, w, h);

        // Radar grid circles
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w * 0.24, 0, Math.PI * 2);
        ctx.arc(w / 2, h / 2, w * 0.43, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshairs
        ctx.beginPath();
        ctx.moveTo(w / 2, 4);
        ctx.lineTo(w / 2, h - 4);
        ctx.moveTo(4, h / 2);
        ctx.lineTo(w - 4, h / 2);
        ctx.stroke();

        if (Array.isArray(this.routeCoords) && this.routeCoords.length > 0 && this.drivePathLength > 0) {
            // Compute bounding box of routeCoords to fit nicely into minimap
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            this.routeCoords.forEach(seg => {
                minX = Math.min(minX, seg.from.x, seg.to.x);
                maxX = Math.max(maxX, seg.from.x, seg.to.x);
                minZ = Math.min(minZ, seg.from.z, seg.to.z);
                maxZ = Math.max(maxZ, seg.from.z, seg.to.z);
            });
            const span = Math.max(20, maxX - minX, maxZ - minZ);
            const pad = 14;
            const scale = (Math.min(w, h) - pad * 2) / span;
            const cx = (minX + maxX) / 2;
            const cz = (minZ + maxZ) / 2;
            const mapPt = (x, z) => ({
                px: w / 2 + (x - cx) * scale,
                py: h / 2 + (z - cz) * scale
            });

            // Route polyline glow + core
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            this.routeCoords.forEach((seg, idx) => {
                const p0 = mapPt(seg.from.x, seg.from.z);
                const p1 = mapPt(seg.to.x, seg.to.z);
                if (idx === 0) ctx.moveTo(p0.px, p0.py);
                ctx.lineTo(p1.px, p1.py);
            });
            ctx.stroke();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();

            // Nearby hotspots along route
            (this.routeHotspotsPlaced || []).forEach(item => {
                const hp = mapPt(item.x, item.z);
                const isFood = item.spot && (item.spot.category === 'food' || item.spot.category === 'street_food' || item.spot.category === 'cafe');
                ctx.fillStyle = isFood ? '#f97316' : '#06b6d4';
                ctx.beginPath();
                ctx.arc(hp.px, hp.py, 2.8, 0, Math.PI * 2);
                ctx.fill();
            });

            // NPC vehicles
            (this.routeTraffic || []).forEach(v => {
                if (!v.mesh || !v.mesh.position) return;
                const vp = mapPt(v.mesh.position.x, v.mesh.position.z);
                ctx.fillStyle = v.direction > 0 ? '#fbbf24' : '#ef4444';
                ctx.fillRect(vp.px - 1.5, vp.py - 1.5, 3, 3);
            });

            // Destination marker
            const lastSeg = this.routeCoords[this.routeCoords.length - 1];
            const destP = mapPt(lastSeg.to.x, lastSeg.to.z);
            ctx.fillStyle = '#10b981';
            ctx.beginPath();
            ctx.arc(destP.px, destP.py, 3.6, 0, Math.PI * 2);
            ctx.fill();

            // Player vehicle chevron on route
            const lane = Number.isFinite(this.playerLaneOffset) ? this.playerLaneOffset : 0;
            const curPos = this.getDrivePathPosition(this.drivePathLength * (this.driveProgress || 0), lane);
            if (curPos) {
                const pp = mapPt(curPos.x, curPos.z);
                ctx.save();
                ctx.translate(pp.px, pp.py);
                ctx.rotate((this.driveHeading + 90) * Math.PI / 180);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(0, -6);
                ctx.lineTo(4.5, 5);
                ctx.lineTo(-4.5, 5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        } else {
            // Static 360 mode centered arrow
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.rotate(-this.theta);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(0, -9);
            ctx.lineTo(6, 7);
            ctx.lineTo(-6, 7);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // North indicator
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('N', w / 2 - 3, 11);
    }

    animate(timestamp = performance.now()) {
        this.animationFrameId = requestAnimationFrame(this.animate);
        const deltaSeconds = this.lastFrameTimestamp === null
            ? 0
            : Math.min((timestamp - this.lastFrameTimestamp) / 1000, 0.1);
        this.lastFrameTimestamp = timestamp;

        // Continuous steering & panning controls
        const leftHeld = this.keysPressed.has('a') || this.keysPressed.has('arrowleft');
        const rightHeld = this.keysPressed.has('d') || this.keysPressed.has('arrowright');
        const qHeld = this.keysPressed.has('q');
        const eHeld = this.keysPressed.has('e');

        if (this.isDriving) {
            if (leftHeld) this.steerLane(-5.4 * deltaSeconds);
            if (rightHeld) this.steerLane(5.4 * deltaSeconds);
            if (qHeld) this.driveLookOffset -= 90 * deltaSeconds;
            if (eHeld) this.driveLookOffset += 90 * deltaSeconds;
        } else {
            if (leftHeld || qHeld) this.lon -= 90 * deltaSeconds;
            if (rightHeld || eHeld) this.lon += 90 * deltaSeconds;
        }

        this.advanceCruiseDrive(deltaSeconds);
        this.updateRouteTraffic(deltaSeconds);

        if (this.isDriving && timestamp - this.lastHudSyncTimestamp > 150) {
            this.lastHudSyncTimestamp = timestamp;
            this.updateHUD();
        }

        if (this.isDriving && this.rainParticles) {
            this.rainParticles.position.set(this.camera.position.x, 0, this.camera.position.z);
        }

        // Clamp latitude (pitch)
        this.lat = Math.max(-85, Math.min(85, this.lat));
        this.phi = THREE.MathUtils.degToRad(90 - this.lat);
        this.theta = THREE.MathUtils.degToRad(this.lon);

        const targetX = 500 * Math.sin(this.phi) * Math.cos(this.theta);
        const targetY = 500 * Math.cos(this.phi);
        const targetZ = 500 * Math.sin(this.phi) * Math.sin(this.theta);

        this.camera.target.set(
            this.camera.position.x + targetX,
            this.camera.position.y + targetY,
            this.camera.position.z + targetZ
        );
        this.camera.lookAt(this.camera.target);
        if (this.isDriving && Math.abs(this.cameraRoll) > 0.0005) {
            this.camera.rotateZ(this.cameraRoll);
        }

        // Traffic car motion (static 360 scene)
        this.cars.forEach(car => {
            car.mesh.position.z += car.speed * car.direction * deltaSeconds;
            if (car.mesh.position.z < -260) {
                car.mesh.position.z = 25;
            } else if (car.mesh.position.z > 25) {
                car.mesh.position.z = -260;
            }
        });

        // Weather rain fall
        if (this.rainParticles && this.rainParticles.material.opacity > 0) {
            const pos = this.rainParticles.geometry.attributes.position.array;
            for (let i = 1; i < pos.length; i += 3) {
                pos[i] -= 50 * deltaSeconds;
                if (pos[i] < 0) pos[i] = 40;
            }
            this.rainParticles.geometry.attributes.position.needsUpdate = true;
        }

        this.renderer.render(this.scene, this.camera);
    }

    advanceCruiseDrive(deltaSeconds) {
        if (!this.isDriving || this.routeCoords.length === 0 || this.drivePathLength === 0) return;

        const laneInitialized = Number.isFinite(this.playerLaneOffset);
        const targetLane = Number.isFinite(this.playerTargetLane)
            ? this.playerTargetLane
            : (laneInitialized ? this.playerLaneOffset : 0);
        let laneOffset = laneInitialized ? this.playerLaneOffset : 0;

        if (laneInitialized) {
            const laneDiff = targetLane - laneOffset;
            laneOffset += laneDiff * Math.min(1, deltaSeconds * 8);
            this.playerLaneOffset = laneOffset;
            const rawRoll = -laneDiff * 0.025;
            const targetRoll = Math.max(-0.06, Math.min(0.06, rawRoll));
            this.cameraRoll = (this.cameraRoll || 0) + (targetRoll - (this.cameraRoll || 0)) * Math.min(1, deltaSeconds * 10);
        }

        const currentDist = this.drivePathLength * this.driveProgress;

        // Traffic collision / tailgating slowdown & overtaking detection
        let effectiveProgressSpeed = this.driveSpeed;
        let blockedNow = false;
        if (Array.isArray(this.routeTraffic) && this.routeTraffic.length > 0) {
            const passedSet = this.passedVehicleIds || (this.passedVehicleIds = new Set());
            this.routeTraffic.forEach(vehicle => {
                const vDist = ((vehicle.distance % this.drivePathLength) + this.drivePathLength) % this.drivePathLength;
                const dAhead = ((vDist - currentDist) % this.drivePathLength + this.drivePathLength) % this.drivePathLength;
                const dBehind = ((currentDist - vDist) % this.drivePathLength + this.drivePathLength) % this.drivePathLength;
                const sameLane = Math.abs((vehicle.laneOffset || 0) - laneOffset) < 1.8;

                if (sameLane && dAhead > 0.5 && dAhead < 11.5) {
                    blockedNow = true;
                    const npcFactor = Math.max(0.28, ((vehicle.speed || 4) / 12) * 1.15);
                    effectiveProgressSpeed = Math.min(effectiveProgressSpeed, npcFactor);
                } else if (vehicle.id && vehicle.direction > 0 && dBehind > 2.2 && dBehind < 8.5 && Math.abs((vehicle.laneOffset || 0) - laneOffset) >= 1.5 && !passedSet.has(vehicle.id)) {
                    passedSet.add(vehicle.id);
                    this.overtakeCount = (this.overtakeCount || 0) + 1;
                    if (typeof this.playPassWhoosh === 'function') this.playPassWhoosh();
                }
            });
        }
        this.trafficBlocked = blockedNow;

        const nextProgressRaw = this.driveProgress + (deltaSeconds * effectiveProgressSpeed / 15);
        if (this.stopAtDestination && nextProgressRaw >= 1.0) {
            this.driveProgress = 1.0;
            this.isDriving = false;
            this.arrivalReached = true;
            if (typeof this.stopEngineAudio === 'function') this.stopEngineAudio();
            if (typeof this.playTurnChime === 'function') this.playTurnChime();
            const playBtn = document.getElementById('btn-drive-play');
            if (playBtn && window.i18n) {
                playBtn.innerHTML = `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
            }
            this.updateHUD();
            return;
        }
        this.driveProgress = nextProgressRaw % 1;

        const position = this.getDrivePathPosition(this.drivePathLength * this.driveProgress, laneOffset);
        if (!position) return;

        if (!Number.isFinite(this.driveHeading)) {
            this.driveHeading = this.getDriveHeading(this.routeCoords[position.segmentIndex]);
        }
        if (!Number.isFinite(this.driveLookOffset)) this.driveLookOffset = 0;
        this.driveHeadingTarget = this.getDriveHeading(this.routeCoords[position.segmentIndex]);
        const headingDifference = ((this.driveHeadingTarget - this.driveHeading + 540) % 360) - 180;
        this.driveHeading += headingDifference * Math.min(1, deltaSeconds * 6);
        if (Math.abs(headingDifference) < 0.01) this.driveHeading = this.driveHeadingTarget;
        this.lon = this.driveHeading + this.driveLookOffset;

        const headingRad = this.driveHeading * Math.PI / 180;
        const fwdX = Math.cos(headingRad);
        const fwdZ = Math.sin(headingRad);
        const vehYaw = Math.atan2(-fwdX, -fwdZ);

        // Position camera (Hood vs 3rd-person Chase) & Player Vehicle
        if (this.cameraMode === 'chase' && this.playerVehicle) {
            this.camera.position.set(position.x - fwdX * 6.8, 3.05, position.z - fwdZ * 6.8);
            this.playerVehicle.visible = true;
            this.playerVehicle.position.set(position.x, 0, position.z);
            this.playerVehicle.rotation.y = vehYaw;
            if (this.playerHoodGroup) this.playerHoodGroup.visible = false;
        } else {
            this.camera.position.set(position.x, 1.8, position.z);
            if (this.playerVehicle) {
                this.playerVehicle.visible = false;
                this.playerVehicle.position.set(position.x, 0, position.z);
                this.playerVehicle.rotation.y = vehYaw;
            }
            if (this.playerHoodGroup) {
                this.playerHoodGroup.visible = true;
                this.playerHoodGroup.position.set(position.x, 1.8, position.z);
                this.playerHoodGroup.rotation.y = vehYaw;
            }
        }

        // Player brake light highlight when braking or blocked
        const braking = blockedNow || (this.keysPressed && (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')));
        if (Array.isArray(this.playerBrakeMaterials)) {
            this.playerBrakeMaterials.forEach(mat => {
                mat.color.setHex(braking ? 0xff3b30 : 0x991b1b);
            });
        }

        // Dynamic speed FOV kick & RPM update
        if (this.camera && this.camera.updateProjectionMatrix && !this.isUserInteracting) {
            const targetFov = 75 + Math.max(0, (effectiveProgressSpeed - 1) * 3.8);
            const curFov = this.fov || 75;
            if (Math.abs(curFov - targetFov) > 0.15) {
                const alpha = Math.min(1, deltaSeconds * 5);
                this.fov = curFov + (targetFov - curFov) * alpha;
                this.camera.fov = this.fov;
                this.camera.updateProjectionMatrix();
            }
        }
        if (typeof this.updateEngineAudioRpm === 'function') {
            this.updateEngineAudioRpm(this.computeEffectiveKmh());
        }

        // Detect passing nearby food/attraction signposts
        if (Array.isArray(this.routeHotspotsPlaced) && this.routeHotspotsPlaced.length > 0) {
            const activeDist = this.drivePathLength * this.driveProgress;
            let closest = null;
            let minGap = 9.5;
            this.routeHotspotsPlaced.forEach(item => {
                const gap = Math.abs(item.routeDistance - activeDist);
                if (gap < minGap) {
                    minGap = gap;
                    closest = item.spot;
                }
            });
            if (this.nearbyHotspot !== closest) {
                this.nearbyHotspot = closest;
                this.updateHUD();
            }
        }

        if (position.segmentIndex !== this.driveSegmentIndex) {
            this.driveSegmentIndex = position.segmentIndex;

            if (this.currentStreetName !== position.street) {
                this.currentStreetName = position.street;
                this.updateHUD();
                this.playTurnChime();
            } else if (position.segmentIndex !== this.lastTickSegmentIndex) {
                this.lastTickSegmentIndex = position.segmentIndex;
                if (typeof this.playTurnTick === 'function' && Math.abs(headingDifference) > 12) {
                    this.playTurnTick();
                }
            }
        }
    }

    destroy() {
        this.stopAnimationLoop();
        if (this.visibilityObserver) this.visibilityObserver.disconnect();
        this.stopEngineAudio();
        this.stopRainSound();
        if (this.renderer && this.renderer.domElement && this.renderer.domElement.parentNode) {
            this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
        }
    }
}

window.StreetView3D = StreetView3D;
