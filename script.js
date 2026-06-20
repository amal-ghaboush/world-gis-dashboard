let map = L.map('map').setView([20,0],2);

let osm = L.tileLayer(
'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
{
attribution:'© OpenStreetMap'
}
);

let topo = L.tileLayer(
'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
{
attribution:'© OpenTopoMap'
}
);

let satellite = L.tileLayer(
'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
{
attribution:'© Esri'
}
);

osm.addTo(map);

let baseMaps = {
"OpenStreetMap": osm,
"Topographic": topo,
"Satellite": satellite
};

L.control.layers(baseMaps,null,{
    collapsed:false
}).addTo(map);
L.control.measure({
position:'topleft',
primaryLengthUnit:'kilometers',
secondaryLengthUnit:'meters'
}).addTo(map);


let geoLayer;
let mode = "gdp";
let selectedYear = 2024;

let gdp = {};
let population = {};
let countriesData;


// 📅 years dropdown
function fillYears(){
let select = document.getElementById("yearSelect");

for(let y=2000; y<=2024; y++){
let opt = document.createElement("option");
opt.value = y;
opt.text = y;
select.appendChild(opt);
}

select.value = selectedYear;

select.addEventListener("change", ()=>{
selectedYear = select.value;
loadMap();
});
}

fillYears();


// 🔢 format numbers
function formatNumber(num){
if(!num) return "No Data";
if(num >= 1e12) return (num/1e12).toFixed(2)+"T";
if(num >= 1e9) return (num/1e9).toFixed(2)+"B";
if(num >= 1e6) return (num/1e6).toFixed(2)+"M";
return num.toLocaleString();
}


// 🎨 color scale
function getColor(v, breaks){
if(!v) return '#ccc';

return v > breaks[4] ? '#08306b' :
       v > breaks[3] ? '#2171b5' :
       v > breaks[2] ? '#4292c6' :
       v > breaks[1] ? '#6baed6' :
       '#9ecae1';
}


// 🚀 load data
async function loadMap(){

document.getElementById("loading").style.display="block";

gdp = {};
population = {};

const gdpApi =
`https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?format=json&per_page=20000&date=${selectedYear}`;

const popApi =
`https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=20000&date=${selectedYear}`;

const gdpData = await (await fetch(gdpApi)).json();
const popData = await (await fetch(popApi)).json();

gdpData[1].forEach(r=>{

if(
r.value &&
r.countryiso3code &&
r.countryiso3code !== "WLD"
){
gdp[r.countryiso3code] = r.value;
}

});
popData[1].forEach(r=>{

if(
r.value &&
r.countryiso3code &&
r.countryiso3code !== "WLD"
){
population[r.countryiso3code] = r.value;
}

});
countriesData = await (await fetch('data/countries.geojson')).json();

renderMap();
updateUI();

document.getElementById("loading").style.display="none";
}


// 🗺️ render map
function renderMap(){

if(geoLayer) geoLayer.remove();

let data = mode==="gdp"?gdp:population;

let values = Object.values(data).filter(v=>v).sort((a,b)=>a-b);

let breaks = [
values[Math.floor(values.length*0.2)],
values[Math.floor(values.length*0.4)],
values[Math.floor(values.length*0.6)],
values[Math.floor(values.length*0.8)],
values[Math.floor(values.length*0.95)]
];


geoLayer = L.geoJSON(countriesData,{

style: f=>{

let iso = f.properties["ISO3166-1-Alpha-3"];
let val = data[iso];

return {
fillColor: getColor(val, breaks),
color:'white',
weight:1,
fillOpacity:0.85
};
},

onEachFeature:(f,layer)=>{

let iso = f.properties["ISO3166-1-Alpha-3"];
let val = data[iso];

layer.bindPopup(`
<b>${f.properties.name}</b><br>
${mode.toUpperCase()}: ${formatNumber(val)}
`);

layer.on("click", ()=>{
map.fitBounds(layer.getBounds());
layer.setStyle({color:"black",weight:3});
});

layer.on("mouseover", ()=>{

layer.setStyle({weight:3, color:"black"});

document.getElementById("countryInfo").innerHTML =
"<b>" + f.properties.name + "</b><br>" +
mode.toUpperCase() + ": " + formatNumber(val) +
"<br>Year: " + selectedYear;

});

layer.on("mouseout", ()=>{

geoLayer.resetStyle(layer);

document.getElementById("countryInfo").innerHTML =
"Move mouse over a country";

});

}

}).addTo(map);
}


// 🔁 toggle
document.getElementById("dataType")
.addEventListener("change",function(){

mode = this.value;

renderMap();
updateUI();

});

// 🔍 search
document.getElementById("searchBtn")
.addEventListener("click", function(){

let val =
document.getElementById("searchBox")
.value
.toLowerCase()
.trim();

geoLayer.eachLayer(layer=>{

let name =
layer.feature.properties.name
.toLowerCase();

if(name.includes(val)){

map.fitBounds(layer.getBounds());

layer.setStyle({
color:'red',
weight:4
});

layer.openPopup();

}

});

});


// 📊 stats
function updateStats(){

let data = Object.values(mode==="gdp"?gdp:population).filter(v=>v);

let max = Math.max(...data);
let min = Math.min(...data);
let avg = data.reduce((a,b)=>a+b,0)/data.length;
let top =
Object.entries(mode==="gdp"?gdp:population)
.sort((a,b)=>b[1]-a[1])[0];
let count = data.length;

document.getElementById("stats").innerHTML=`
<b>${mode.toUpperCase()} Statistics</b><br>
Countries: ${count}<br>
Top Country: ${top[0]}<br>
Max: ${formatNumber(max)}<br>
Min: ${formatNumber(min)}<br>
Avg: ${formatNumber(avg)}
`;
}


// 📈 chart
function drawChart(){

let data = Object.entries(mode==="gdp"?gdp:population)
.sort((a,b)=>b[1]-a[1])
.slice(0,10);

new Chart(document.getElementById("chart"),{
type:'bar',
data:{
labels:data.map(d=>d[0]),
datasets:[{
label:"Top 10",
data:data.map(d=>d[1]),
backgroundColor:'#2171b5'
}]
}
});
}


function updateUI(){
updateStats();
drawChart();
updateLegend(); // 
}


// 🔄 reset
function resetMap(){
map.setView([20,0],2);
}


// 📥 download
function downloadMap(){
html2canvas(document.getElementById("map")).then(canvas=>{
let a=document.createElement("a");
a.download="map.png";
a.href=canvas.toDataURL();
a.click();
});
}
let legend;

function updateLegend(){

    if(legend){
        map.removeControl(legend);
    }

    legend = L.control({position:'bottomright'});

    legend.onAdd = function(){

        let div = L.DomUtil.create('div','legend');

        let title =
            mode === "gdp"
            ? `GDP Scale (${selectedYear})`
            : `Population Scale (${selectedYear})`;

        div.innerHTML = `
        <b>${title}</b><br>
        <i style="background:#08306b"></i> Very High<br>
        <i style="background:#2171b5"></i> High<br>
        <i style="background:#4292c6"></i> Medium High<br>
        <i style="background:#6baed6"></i> Medium<br>
        <i style="background:#9ecae1"></i> Low<br>
        <i style="background:#ccc"></i> No Data
        `;

        return div;
    };

    legend.addTo(map);
}
function locateMe(){

map.locate({
setView:true,
maxZoom:6
});

map.on("locationfound",function(e){

L.marker(e.latlng)
.addTo(map)
.bindPopup("My Location")
.openPopup();

});

}

// 🚀 start
loadMap();

