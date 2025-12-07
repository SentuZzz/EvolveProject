const ORS_API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjQ4YjBhMTIxNjRmNTRiMDM4ZmM2NzRiYTA3MjZiODcxIiwiaCI6Im11cm11cjY0In0=";

let map;
let points = [];
let markers = [];
let routeLines = [];
let gaRunning = false;
let gaPaused = false;
let currentTimeout = null;
let totalGenerations = 0;

document.addEventListener("DOMContentLoaded", () => {
    map = L.map('map').setView([55.75, 37.62], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

    map.on('click', e => addPoint(e.latlng));

    document.getElementById('startBtn').addEventListener('click', startGA);
    document.getElementById('pauseBtn').addEventListener('click', togglePause);
    document.getElementById('stopBtn').addEventListener('click', stopGA);
    document.getElementById('clearBtn').addEventListener('click', clearPoints);
});

function getParams() {
    return {
        population: parseInt(document.getElementById('population').value),
        generations: parseInt(document.getElementById('generations').value),
        crossover: parseFloat(document.getElementById('crossover').value),
        mutation: parseFloat(document.getElementById('mutation').value),
        selection: document.getElementById('selection').value
    };
}

function addPoint(latlng) {
    if (points.length >= 50) { alert("Максимум 50 точек!"); return; }
    const marker = L.marker(latlng).addTo(map);
    const idx = markers.length;
    markers.push(marker);
    points.push({lat: latlng.lat, lng: latlng.lng});
    updatePointsCount();

    marker.bindPopup(`<b>Точка ${idx}</b><br><button onclick="removePoint(${idx})">Удалить</button>`);
    marker.on('contextmenu', () => marker.openPopup());
}

function removePoint(idx) {
    if (markers[idx]) {
        map.removeLayer(markers[idx]);
        markers.splice(idx, 1);
        points.splice(idx, 1);
        clearRouteLines();
        markers.forEach((m, i) => {
            m.setPopupContent(`<b>Точка ${i}</b><br><button onclick="removePoint(${i})">Удалить</button>`);
        });
        updatePointsCount();
    }
}

function updatePointsCount() {
    document.getElementById('pointsCount').innerText = points.length;
}

function clearRouteLines() {
    routeLines.forEach(l => map.removeLayer(l));
    routeLines = [];
}

async function getRouteByRoad(pointsArray) {
    if (pointsArray.length < 2) return [];
    const coordinates = pointsArray.map(p => [p.lng, p.lat]);
    const body = { coordinates: coordinates, instructions: false, geometry: true };
    try {
        const response = await fetch("https://api.openrouteservice.org/v2/directions/driving-car/geojson", {
            method: "POST",
            headers: { "Authorization": ORS_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        return data.features[0].geometry.coordinates.map(c => [c[1], c[0]]);
    } catch (e) {
        console.error("Ошибка ORS:", e);
        return pointsArray.map(p => [p.lat, p.lng]);
    }
}

async function updateRoute(routeIndices = null) {
    clearRouteLines();
    if (!routeIndices) return;
    const routePoints = routeIndices.map(i => points[i]);
    const roadLatLngs = await getRouteByRoad(routePoints);
    if (roadLatLngs.length > 0) {
        const line = L.polyline(roadLatLngs, { color: 'red' }).addTo(map);
        routeLines.push(line);
    }
}

function startGA() {
    if (points.length < 2) { alert("Добавьте хотя бы 2 точки!"); return; }

    const params = getParams();
    fetch('/start', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({points: points, params: params})
    })
    .then(res => res.json())
    .then(data => {
        gaRunning = true;
        gaPaused = false;
        totalGenerations = params.generations;
        document.getElementById('maxGeneration').innerText = totalGenerations;
        updateUI(data);
        autoRunGA();
    });
}

function autoRunGA() {
    if (!gaRunning || gaPaused) return;
    fetch('/next', { method: 'POST' })
        .then(res => res.json())
        .then(data => {
            if (data.error) { gaRunning = false; return; }
            updateUI(data);
            if (!data.done) {
                currentTimeout = setTimeout(autoRunGA, 200);
            } else {
                gaRunning = false;
            }
        });
}

function togglePause() {
    if (!gaRunning) return;
    gaPaused = !gaPaused;
    if (!gaPaused) autoRunGA();
    document.getElementById('pauseBtn').innerText = gaPaused ? "Resume" : "Pause";
}

function stopGA() {
    gaRunning = false;
    gaPaused = false;
    if (currentTimeout) clearTimeout(currentTimeout);
    document.getElementById('pauseBtn').innerText = "Pause";
}

function clearPoints() {
    stopGA();
    markers.forEach(m => map.removeLayer(m));
    markers = [];
    points = [];
    clearRouteLines();
    document.getElementById('generation').innerText = 0;
    document.getElementById('distance').innerText = 0;
    document.getElementById('progressBar').style.width = '0%';
}

function updateUI(data) {
    document.getElementById('generation').innerText = data.generation;
    document.getElementById('distance').innerText = data.distance.toFixed(2);
    updateRoute(data.route);
    const progress = totalGenerations > 0 ? (data.generation / totalGenerations) * 100 : 0;
    document.getElementById('progressBar').style.width = progress + '%';
}
