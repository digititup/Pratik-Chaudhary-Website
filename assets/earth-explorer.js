(function () {
  'use strict';

  // Story Data mapped to Real Earth Coordinates
  var STORIES = [
    {
      id: 'nepal-it-gov',
      title: 'Inhouse IT Team of Nepal Government & Digital Infrastructure',
      loc: 'Singha Durbar, Kathmandu',
      country: 'Nepal',
      lat: 27.6980,
      lng: 85.3210,
      cat: 'tech',
      catName: 'Policy & Tech',
      videoId: 'hGUuLQaL9gI',
      takeaway: 'How Nepal Government developers built core tax, citizenship, and passport systems internally without millions in foreign vendor licensing.',
      desc: 'An investigative behind-the-scenes look into Nepal Government\'s in-house software engineers building national digital portals inside Singha Durbar.',
      link: 'https://www.youtube.com/watch?v=hGUuLQaL9gI'
    },
    {
      id: 'flight-cost-ktm-pkr',
      title: 'Decoding the Real Cost of a 25-Min Domestic Flight in Nepal',
      loc: 'Tribhuvan Airport, Kathmandu',
      country: 'Nepal',
      lat: 27.6966,
      lng: 85.3591,
      cat: 'economy',
      catName: 'Aviation & Cost',
      videoId: 'CXJo3bXvOi0',
      takeaway: 'Where does the Rs 5,500 ticket go? Rs 2,200 for ATF fuel, Rs 1,100 airport taxes, insurance premiums, leaving thin airline operating margins.',
      desc: 'Breaking down airline balance sheets, airport passenger fees, fuel surcharges, and high-altitude flight safety costs in Nepal.',
      link: 'https://www.youtube.com/watch?v=CXJo3bXvOi0'
    },
    {
      id: 'yatri-ev-innovation',
      title: 'Inside Nepal\'s Made-In-Nepal EV Revolution (Yatri P2)',
      loc: 'Yatri Workshop, Kathmandu',
      country: 'Nepal',
      lat: 27.6710,
      lng: 85.3380,
      cat: 'tech',
      catName: 'Innovation',
      videoId: 'VJcx64BvP2M',
      takeaway: 'Homegrown engineering talent designing custom telemetry, steel trellis chassis, and battery management systems in Kathmandu.',
      desc: 'On-ground visit to the Yatri design lab testing electric motorcycles built specifically for rugged Himalayan terrain and urban congestion.',
      link: 'https://www.youtube.com/watch?v=VJcx64BvP2M'
    },
    {
      id: 'cyber-law-privacy',
      title: 'Social Media Photo Rights & Cyber Law in Nepal',
      loc: 'Cyber Bureau, Kathmandu',
      country: 'Nepal',
      lat: 27.7172,
      lng: 85.3240,
      cat: 'tech',
      catName: 'Digital Rights',
      videoId: 'Og1QHNBlUpg',
      takeaway: 'Posting a photo publicly does not transfer copyright. Electronic Transactions Act & privacy rights protect creator ownership in Nepal.',
      desc: 'A complete legal explainer on digital media permissions, cyber harassment provisions, and content creators\' intellectual property protections.',
      link: 'https://www.youtube.com/watch?v=Og1QHNBlUpg'
    },
    {
      id: 'road-sinkholes-ktm',
      title: 'The Science Behind Road Sinkholes & Potholes in Kathmandu',
      loc: 'Ring Road, Kathmandu',
      country: 'Nepal',
      lat: 27.6850,
      lng: 85.3050,
      cat: 'science',
      catName: 'Science & City',
      videoId: 'rbQErZEaBpM',
      takeaway: 'Monsoon underground water piping erosion, uncompacted sub-base gravel, and inadequate asphalt bitumen drainage lead to collapse.',
      desc: 'Decoding civil engineering specifications, sub-surface geology of Kathmandu\'s ancient lakebed soil, and road contract accountability.',
      link: 'https://www.youtube.com/watch?v=rbQErZEaBpM'
    },
    {
      id: 'nepalgunj-heatwave',
      title: 'Heat Waves in Nepalgunj: Terai Climate Vulnerability',
      loc: 'Nepalgunj, Banke',
      country: 'Nepal',
      lat: 28.0500,
      lng: 81.6167,
      cat: 'climate',
      catName: 'Climate & Society',
      videoId: 'ctNrLl6U-oI',
      takeaway: 'Temperatures surpassing 44°C combined with high humidity create life-threatening wet-bulb conditions in the western Terai flatlands.',
      desc: 'Investigating urban heat island effects, agricultural drought, water table depletion, and adaptation strategies for southern Nepal.',
      link: 'https://www.youtube.com/watch?v=ctNrLl6U-oI'
    },
    {
      id: 'nepal-japan-migration',
      title: 'Why 18-Year-Old Nepalis Are Skipping College for Japan',
      loc: 'Tokyo & Shinjuku',
      country: 'Japan',
      lat: 35.6762,
      lng: 139.6503,
      cat: 'global',
      catName: 'Global Economy',
      videoId: 'aK_RPqNULQc',
      takeaway: 'Japan\'s demographic crunch (over 29% senior population) created unprecedented demand for student visas and service sector workforce.',
      desc: 'Decoding the economic reality of language school tuition, hourly wage caps, foreign currency remittances, and career futures in Tokyo.',
      link: 'https://www.youtube.com/watch?v=aK_RPqNULQc'
    },
    {
      id: 'makalu-14-peaks',
      title: 'What Nirmal Purja Actually Achieved: The 14 Peaks Record',
      loc: 'Mt. Makalu & Everest',
      country: 'Nepal Himalayas',
      lat: 27.8897,
      lng: 87.0888,
      cat: 'global',
      catName: 'Human Limits',
      videoId: 'kv2hh62Tfak',
      takeaway: 'Climbing all 14 eight-thousanders in 6 months and 6 days — breaking the prior world record of nearly 8 years.',
      desc: 'The physiology of oxygen deprivation in the Death Zone, meteorological forecasting, fixed-rope logistics, and Sherpa mountain mastery.',
      link: 'https://www.youtube.com/watch?v=kv2hh62Tfak'
    },
    {
      id: 'google-ai-gemini',
      title: 'Google AI Plus Free for Nepali Students (Gemini & LLMs)',
      loc: 'Silicon Valley, California',
      country: 'USA',
      lat: 37.3861,
      lng: -122.0839,
      cat: 'tech',
      catName: 'AI & Future',
      videoId: 'DHLrxr6W16s',
      takeaway: 'Multimodal AI reasoning (vision, code, audio) accessible free for student accounts, changing coding and self-learning worldwide.',
      desc: 'How large language models are trained on billions of parameters, prompt engineering strategies, and unlocking advanced AI tools for students.',
      link: 'https://www.youtube.com/watch?v=DHLrxr6W16s'
    },
    {
      id: 'indian-plate-cars',
      title: 'Indian Number Plate Cars in Nepal: Customs & Rules',
      loc: 'Birgunj Border Crossing',
      country: 'Nepal / India Border',
      lat: 27.0130,
      lng: 84.8770,
      cat: 'economy',
      catName: 'Customs & Trade',
      videoId: 'GSl17LsbpE4',
      takeaway: 'Temporary entry permits (Suvidha), daily custom fees, and strict vehicle tax laws governing cross-border automobile movement.',
      desc: 'Explaining border customs protocols, transport security regulations, and the economic rationale behind automobile import tariffs in Nepal.',
      link: 'https://www.youtube.com/watch?v=GSl17LsbpE4'
    },
    {
      id: 'digital-driving-license',
      title: 'Smart Card & Online Driving License Systems in Nepal',
      loc: 'Yatayat Karyalaya, Ekantakuna',
      country: 'Nepal',
      lat: 27.6680,
      lng: 85.3120,
      cat: 'tech',
      catName: 'Digital Gov',
      videoId: 'UkJWCBmipMc',
      takeaway: 'Transitioning from paper cards to centralized biometric databases, smart chip shortages, and QR-based traffic verification apps.',
      desc: 'Investigating the backlog of smart licenses, printing infrastructure, online registration hurdles, and road safety tech in Nepal.',
      link: 'https://www.youtube.com/watch?v=UkJWCBmipMc'
    }
  ];

  var container, scene, camera, renderer, controls;
  var earthGroup, earthMesh, cloudMesh, atmosphereMesh;
  var markers = [];
  var arcs = [];
  var raycaster = new THREE.Raycaster();
  var mouse = new THREE.Vector2();
  var tooltipEl, dossierEl;
  var selectedStory = null;
  var isAnimatingCamera = false;
  var isTouring = false;
  var tourIndex = 0;
  var tourTimer = null;
  var activeCategory = 'all';

  var GLOBE_RADIUS = 2.0;

  // Fallback procedural canvas texture for guaranteed instant render
  function createProceduralEarthTexture() {
    var c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    var ctx = c.getContext('2d');
    // Deep ocean
    var oceanGrad = ctx.createLinearGradient(0, 0, 0, 512);
    oceanGrad.addColorStop(0, '#0c1b24');
    oceanGrad.addColorStop(0.5, '#07151e');
    oceanGrad.addColorStop(1, '#0c1b24');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Grid lines & landmass hints
    ctx.strokeStyle = 'rgba(1, 141, 46, 0.15)';
    ctx.lineWidth = 1;
    for (var x = 0; x < 1024; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
    for (var y = 0; y < 512; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function init() {
    container = document.getElementById('globe-canvas-container');
    if (!container || typeof THREE === 'undefined') return;

    tooltipEl = document.getElementById('pin-tooltip');
    dossierEl = document.getElementById('dossier-panel');

    var w = container.clientWidth || window.innerWidth;
    var h = container.clientHeight || window.innerHeight;

    // 1. Scene & Camera
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    camera.position.set(0, 1.8, 5.2);

    // 2. WebGL Renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (renderer.toneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
    }
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 3. Orbit Controls
    var OrbitControlsConstructor = THREE.OrbitControls || window.OrbitControls;
    if (OrbitControlsConstructor) {
      controls = new OrbitControlsConstructor(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.minDistance = 2.6;
      controls.maxDistance = 8.5;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.4;
      controls.enablePan = false;
    }

    // 4. Lights
    var ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    var sunLight = new THREE.DirectionalLight(0xffffff, 1.3);
    sunLight.position.set(6, 4, 5);
    scene.add(sunLight);

    var emeraldFill = new THREE.DirectionalLight(0x018d2e, 0.65);
    emeraldFill.position.set(-6, -2, -4);
    scene.add(emeraldFill);

    // 5. Starfield Background
    createStarfield();

    // 6. Earth Mesh Group
    earthGroup = new THREE.Group();
    scene.add(earthGroup);

    createEarth();
    createMarkers();
    createTrajectoryArcs();

    // 7. Event Listeners
    window.addEventListener('resize', onWindowResize, false);
    container.addEventListener('mousemove', onMouseMove, false);
    container.addEventListener('click', onMouseClick, false);
    container.addEventListener('touchstart', onTouchStart, { passive: true });

    document.addEventListener('keydown', onKeyDown, false);

    // 8. Setup UI Elements
    setupUI();

    // 9. Initial focus on Nepal
    setTimeout(function () {
      focusOnStory(STORIES[0], false);
    }, 800);

    // 10. Animation Loop
    animate();
  }

  function latLngToVector3(lat, lng, radius) {
    var phi = (90 - lat) * (Math.PI / 180);
    var theta = (lng + 180) * (Math.PI / 180);
    var x = -(radius * Math.sin(phi) * Math.cos(theta));
    var z = (radius * Math.sin(phi) * Math.sin(theta));
    var y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
  }

  function createEarth() {
    var textureLoader = new THREE.TextureLoader();

    var fallbackTexture = createProceduralEarthTexture();
    var earthMat = new THREE.MeshStandardMaterial({
      map: fallbackTexture,
      roughness: 0.65,
      metalness: 0.1
    });

    // Asynchronously load HD textures
    textureLoader.load('assets/img/globe/earth_day.jpg', function (tex) {
      earthMat.map = tex;
      earthMat.needsUpdate = true;
    });

    textureLoader.load('assets/img/globe/earth_specular.jpg', function (tex) {
      earthMat.roughnessMap = tex;
      earthMat.needsUpdate = true;
    });

    textureLoader.load('assets/img/globe/earth_normal.jpg', function (tex) {
      earthMat.normalMap = tex;
      earthMat.normalScale = new THREE.Vector2(0.85, 0.85);
      earthMat.needsUpdate = true;
    });

    var earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
    earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthGroup.add(earthMesh);

    // Clouds
    var cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.015, 64, 64);
    var cloudMat = new THREE.MeshStandardMaterial({
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending
    });
    textureLoader.load('assets/img/globe/earth_clouds.jpg', function (tex) {
      cloudMat.map = tex;
      cloudMat.needsUpdate = true;
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    earthGroup.add(cloudMesh);

    // Atmosphere Glow Shader
    var atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.15, 64, 64);
    var atmosMat = new THREE.ShaderMaterial({
      vertexShader: [
        'varying vec3 vNormal;',
        'void main() {',
        '  vNormal = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vNormal;',
        'void main() {',
        '  float intensity = pow(0.68 - dot(vNormal, vec3(0, 0, 1.0)), 2.6);',
        '  gl_FragColor = vec4(0.004, 0.553, 0.18, 1.0) * intensity * 1.8;',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true
    });
    atmosphereMesh = new THREE.Mesh(atmosGeo, atmosMat);
    earthGroup.add(atmosphereMesh);
  }

  function createStarfield() {
    var starGeo = new THREE.BufferGeometry();
    var starCount = 1200;
    var starPos = new Float32Array(starCount * 3);

    for (var i = 0; i < starCount * 3; i += 3) {
      var r = 80 + Math.random() * 120;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos((Math.random() * 2) - 1);
      starPos[i] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i + 2] = r * Math.cos(phi);
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    var starMat = new THREE.PointsMaterial({
      color: 0x86efac,
      size: 0.85,
      transparent: true,
      opacity: 0.65
    });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
  }

  function createMarkers() {
    STORIES.forEach(function (story, idx) {
      var pos = latLngToVector3(story.lat, story.lng, GLOBE_RADIUS);

      var markerGroup = new THREE.Group();
      markerGroup.position.copy(pos);
      markerGroup.lookAt(new THREE.Vector3(0, 0, 0));

      // Pole
      var stemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8);
      stemGeo.rotateX(Math.PI / 2);
      stemGeo.translate(0, 0, -0.08);
      var stemMat = new THREE.MeshBasicMaterial({ color: 0x02ab38 });
      var stemMesh = new THREE.Mesh(stemGeo, stemMat);
      markerGroup.add(stemMesh);

      // Glowing Head
      var headGeo = new THREE.SphereGeometry(0.042, 16, 16);
      headGeo.translate(0, 0, -0.16);
      var headMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      var headMesh = new THREE.Mesh(headGeo, headMat);
      markerGroup.add(headMesh);

      // Pulsing Base Ring
      var ringGeo = new THREE.RingGeometry(0.03, 0.075, 24);
      var ringMat = new THREE.MeshBasicMaterial({
        color: 0x018d2e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      });
      var ringMesh = new THREE.Mesh(ringGeo, ringMat);
      markerGroup.add(ringMesh);

      markerGroup.userData = {
        story: story,
        index: idx,
        headMesh: headMesh,
        ringMesh: ringMesh,
        origPos: pos.clone()
      };

      earthGroup.add(markerGroup);
      markers.push(markerGroup);
    });
  }

  function createTrajectoryArcs() {
    var ktmPos = latLngToVector3(27.7172, 85.3240, GLOBE_RADIUS);

    var targets = [
      { lat: 35.6762, lng: 139.6503, color: 0x34d399 },
      { lat: 37.3861, lng: -122.0839, color: 0x10b981 },
      { lat: 27.8897, lng: 87.0888, color: 0x6ee7b7 },
      { lat: 28.0500, lng: 81.6167, color: 0x4ade80 }
    ];

    targets.forEach(function (tgt) {
      var destPos = latLngToVector3(tgt.lat, tgt.lng, GLOBE_RADIUS);
      var mid = ktmPos.clone().add(destPos).multiplyScalar(0.5);
      var dist = ktmPos.distanceTo(destPos);
      var altitude = GLOBE_RADIUS + (dist * 0.45);
      mid.normalize().multiplyScalar(altitude);

      var curve = new THREE.QuadraticBezierCurve3(ktmPos, mid, destPos);
      var points = curve.getPoints(45);
      var arcGeo = new THREE.BufferGeometry().setFromPoints(points);

      var arcMat = new THREE.LineBasicMaterial({
        color: tgt.color,
        transparent: true,
        opacity: 0.55,
        linewidth: 1.5
      });

      var arcLine = new THREE.Line(arcGeo, arcMat);
      earthGroup.add(arcLine);
      arcs.push({ line: arcLine, curve: curve });
    });
  }

  function flyToCoordinate(lat, lng, onComplete) {
    if (controls) controls.autoRotate = false;
    isAnimatingCamera = true;

    var targetVec = latLngToVector3(lat, lng, 4.4);
    var startPos = camera.position.clone();
    var startTime = performance.now();
    var duration = 1300;

    function step(now) {
      var elapsed = now - startTime;
      var t = Math.min(elapsed / duration, 1);
      var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      camera.position.lerpVectors(startPos, targetVec, ease);
      camera.lookAt(0, 0, 0);

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        isAnimatingCamera = false;
        if (controls) {
          controls.target.set(0, 0, 0);
          controls.update();
        }
        if (onComplete) onComplete();
      }
    }

    requestAnimationFrame(step);
  }

  function focusOnStory(story, autoOpen) {
    if (!story) return;
    selectedStory = story;
    highlightMarker(story.id);
    highlightChip(story.id);

    flyToCoordinate(story.lat, story.lng, function () {
      if (autoOpen !== false) {
        openDossier(story);
      }
    });
  }

  function highlightMarker(storyId) {
    markers.forEach(function (m) {
      var isTarget = m.userData.story.id === storyId;
      m.userData.headMesh.material.color.setHex(isTarget ? 0xffffff : 0x34d399);
      m.userData.headMesh.scale.setScalar(isTarget ? 1.5 : 1.0);
    });
  }

  function highlightChip(storyId) {
    var chips = document.querySelectorAll('.pin-chip');
    chips.forEach(function (chip) {
      var isTarget = chip.getAttribute('data-id') === storyId;
      chip.classList.toggle('active', isTarget);
      if (isTarget) {
        chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
  }

  function openDossier(story) {
    if (!dossierEl) return;

    var catEl = document.getElementById('dossier-cat');
    var titleEl = document.getElementById('dossier-title');
    var coordsEl = document.getElementById('dossier-coords');
    var locEl = document.getElementById('dossier-loc');
    var takeawayEl = document.getElementById('dossier-takeaway-text');
    var descEl = document.getElementById('dossier-desc');
    var videoContainer = document.getElementById('dossier-video-container');
    var watchBtn = document.getElementById('dossier-watch-btn');

    if (catEl) catEl.textContent = story.catName;
    if (titleEl) titleEl.textContent = story.title;
    if (locEl) locEl.textContent = story.loc + ', ' + story.country;
    if (coordsEl) coordsEl.textContent = story.lat.toFixed(4) + '° N, ' + story.lng.toFixed(4) + '° E';
    if (takeawayEl) takeawayEl.textContent = story.takeaway;
    if (descEl) descEl.textContent = story.desc;
    if (watchBtn) watchBtn.href = story.link;

    if (videoContainer) {
      videoContainer.innerHTML = '<div class="dossier-thumb-cover" onclick="DR_EARTH.playVideo(\'' + story.videoId + '\')">' +
        '<img src="https://i.ytimg.com/vi/' + story.videoId + '/hqdefault.jpg" alt="' + story.title + '">' +
        '<div class="dossier-play-btn"><svg viewBox="0 0 24 24" width="24" height="24" fill="#fff"><path d="M8 5v14l11-7z"/></svg></div>' +
        '</div>';
    }

    dossierEl.classList.add('open');
  }

  function closeDossier() {
    if (dossierEl) dossierEl.classList.remove('open');
    if (controls) controls.autoRotate = true;
  }

  function playVideo(videoId) {
    var videoContainer = document.getElementById('dossier-video-container');
    if (videoContainer) {
      videoContainer.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      closeDossier();
    } else if (e.key === 'ArrowRight') {
      navigateStory(1);
    } else if (e.key === 'ArrowLeft') {
      navigateStory(-1);
    }
  }

  function navigateStory(delta) {
    var idx = 0;
    if (selectedStory) {
      idx = STORIES.findIndex(function (s) { return s.id === selectedStory.id; });
    }
    idx = (idx + delta + STORIES.length) % STORIES.length;
    focusOnStory(STORIES[idx], true);
  }

  function setupUI() {
    var carousel = document.getElementById('pin-carousel');
    if (carousel) {
      carousel.innerHTML = '';
      STORIES.forEach(function (story) {
        var chip = document.createElement('div');
        chip.className = 'pin-chip';
        chip.setAttribute('data-id', story.id);
        chip.setAttribute('data-cat', story.cat);
        chip.innerHTML = '<div class="pin-chip-header">' +
          '<span class="pin-chip-loc">📍 ' + story.loc.split(',')[0] + '</span>' +
          '<span class="pin-chip-cat">' + story.catName + '</span>' +
          '</div>' +
          '<div class="pin-chip-title">' + story.title + '</div>';

        chip.addEventListener('click', function () {
          focusOnStory(story, true);
        });
        carousel.appendChild(chip);
      });
    }

    var filterBtns = document.querySelectorAll('.cat-filter-btn');
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeCategory = btn.getAttribute('data-cat');
        filterMarkers(activeCategory);
      });
    });

    var searchInput = document.getElementById('map-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        var q = e.target.value.toLowerCase().trim();
        searchMarkers(q);
      });
    }

    var tourBtn = document.getElementById('tour-btn');
    if (tourBtn) {
      tourBtn.addEventListener('click', toggleGuidedTour);
    }

    var closeBtn = document.getElementById('dossier-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeDossier);
    }
  }

  function filterMarkers(cat) {
    markers.forEach(function (m) {
      var show = (cat === 'all' || m.userData.story.cat === cat);
      m.visible = show;
    });

    var chips = document.querySelectorAll('.pin-chip');
    chips.forEach(function (chip) {
      var show = (cat === 'all' || chip.getAttribute('data-cat') === cat);
      chip.style.display = show ? 'flex' : 'none';
    });
  }

  function searchMarkers(q) {
    markers.forEach(function (m) {
      var s = m.userData.story;
      var match = !q || s.title.toLowerCase().includes(q) || s.loc.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
      m.visible = match;
    });

    var chips = document.querySelectorAll('.pin-chip');
    chips.forEach(function (chip) {
      var s = STORIES.find(function (item) { return item.id === chip.getAttribute('data-id'); });
      if (!s) return;
      var match = !q || s.title.toLowerCase().includes(q) || s.loc.toLowerCase().includes(q);
      chip.style.display = match ? 'flex' : 'none';
    });
  }

  function toggleGuidedTour() {
    isTouring = !isTouring;
    var tourBtn = document.getElementById('tour-btn');
    if (tourBtn) {
      tourBtn.innerHTML = isTouring ? '⏸️ <span>Pause Tour</span>' : '🚀 <span>Start World Tour</span>';
    }

    if (isTouring) {
      tourNext();
    } else {
      clearTimeout(tourTimer);
    }
  }

  function tourNext() {
    if (!isTouring) return;
    var story = STORIES[tourIndex % STORIES.length];
    focusOnStory(story, true);
    tourIndex++;
    tourTimer = setTimeout(tourNext, 9000);
  }

  function onMouseMove(e) {
    if (!renderer) return;
    var rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    var visibleMarkers = markers.filter(function (m) { return m.visible; });
    var hits = raycaster.intersectObjects(visibleMarkers, true);

    if (hits.length > 0) {
      container.style.cursor = 'pointer';
      var topGroup = hits[0].object.parent;
      while (topGroup && !topGroup.userData.story) {
        topGroup = topGroup.parent;
      }
      if (topGroup && topGroup.userData.story && tooltipEl) {
        var s = topGroup.userData.story;
        tooltipEl.querySelector('.pin-tooltip-title').textContent = s.title;
        tooltipEl.querySelector('.pin-tooltip-sub').textContent = '📍 ' + s.loc;
        tooltipEl.style.left = e.clientX + 'px';
        tooltipEl.style.top = e.clientY + 'px';
        tooltipEl.classList.add('visible');
      }
    } else {
      container.style.cursor = 'grab';
      if (tooltipEl) tooltipEl.classList.remove('visible');
    }
  }

  function onMouseClick(e) {
    if (!renderer) return;
    raycaster.setFromCamera(mouse, camera);
    var visibleMarkers = markers.filter(function (m) { return m.visible; });
    var hits = raycaster.intersectObjects(visibleMarkers, true);

    if (hits.length > 0) {
      var topGroup = hits[0].object.parent;
      while (topGroup && !topGroup.userData.story) {
        topGroup = topGroup.parent;
      }
      if (topGroup && topGroup.userData.story) {
        focusOnStory(topGroup.userData.story, true);
      }
    }
  }

  function onTouchStart() {
    if (controls) controls.autoRotate = false;
  }

  function onWindowResize() {
    if (!camera || !renderer || !container) return;
    var w = container.clientWidth || window.innerWidth;
    var h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function animate() {
    requestAnimationFrame(animate);

    if (cloudMesh) {
      cloudMesh.rotation.y += 0.00035;
    }

    var time = performance.now() * 0.003;
    markers.forEach(function (m) {
      var pulse = 1.0 + Math.sin(time + m.userData.index) * 0.35;
      m.userData.ringMesh.scale.set(pulse, pulse, 1);
      m.userData.ringMesh.material.opacity = 0.9 - (pulse - 1.0) * 0.8;
    });

    if (controls && !isAnimatingCamera) {
      controls.update();
    }

    renderer.render(scene, camera);
  }

  window.DR_EARTH = {
    init: init,
    focusOnStory: focusOnStory,
    playVideo: playVideo,
    closeDossier: closeDossier,
    navigateStory: navigateStory
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
