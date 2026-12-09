const match = document.querySelector('.match');
const home = match.querySelector('[data-place="home"]');
const stage = match.querySelector('.match-stage');
if ('IntersectionObserver' in window) {
  match.classList.add('enhanced');
  const updateScene = () => {
    stage.classList.toggle('home', home.getBoundingClientRect().top < innerHeight * 0.62);
  };
  const observer = new IntersectionObserver(updateScene, { rootMargin: '0px 0px -38% 0px' });
  observer.observe(home);
  window.addEventListener('pageshow', updateScene);
  window.addEventListener('resize', updateScene);
}

const schoolControl = document.querySelector('.school-control');
const schoolChoice = document.querySelector('#school-choice');
const schoolNote = document.querySelector('#school-note');
const schoolRows = [...document.querySelectorAll('.school-calendar tbody tr')];
const schoolName = row => row.querySelector('th').textContent;
for (const row of [...schoolRows].sort((a, b) => schoolName(a).localeCompare(schoolName(b), 'ko'))) {
  schoolChoice.add(new Option(schoolName(row), row.dataset.code));
}

function showSchool() {
  const selected = schoolRows.find(row => row.dataset.code === schoolChoice.value);
  for (const row of schoolRows) row.hidden = Boolean(selected && row !== selected);
  for (const cell of document.querySelectorAll('.center-calendar .gap')) cell.hidden = !selected;
  const mealResult = document.querySelector('#school-meal-result');
  const meal = selected?.dataset.meal;
  mealResult.hidden = !meal;
  if (meal) {
    mealResult.textContent = meal === 'menu'
      ? '이 학교의 12월 21~24일 식단은 나이스에 올라와 있습니다. 방학 중 누가 이용할 수 있는지는 학교 안내에서 확인하세요. '
      : '방학 첫 평일의 학교 식단은 나이스에서 확인되지 않았습니다. 학교 돌봄교실의 식사 안내는 학교에, 아이휴센터 식사는 해당 센터에 문의하세요. ';
    const url = new URL('https://open.neis.go.kr/hub/mealServiceDietInfo');
    url.search = new URLSearchParams({
      ATPT_OFCDC_SC_CODE: 'B10', SD_SCHUL_CODE: selected.dataset.code,
      MLSV_YMD: selected.dataset.firstWeekday.replaceAll('-', ''), MMEAL_SC_CODE: '2'
    });
    const link = document.createElement('a');
    link.href = url.href;
    link.textContent = '이날의 나이스 중식 기록 ↗';
    mealResult.append(link);
  }
  if (!selected) {
    schoolNote.textContent = '42개 학교의 방학 시작일과 첫 평일을 아래 표에 모두 표시합니다.';
    return;
  }

  schoolNote.textContent = schoolName(selected) + ' 방학 첫 평일은 ' + selected.cells[2].textContent + '입니다.';
  const schoolDate = Date.parse(selected.dataset.firstWeekday);
  for (const row of document.querySelectorAll('.center-calendar tbody tr')) {
    const days = (Date.parse(row.dataset.start) - schoolDate) / 86400000;
    let difference = '같은 날 시작';
    if (days > 0) difference = days + '일 뒤 시작';
    if (days < 0) difference = -days + '일 앞서 시작';
    row.cells[2].textContent = difference;
  }
}

schoolChoice.value = '7051157';
showSchool();
schoolChoice.addEventListener('change', showSchool);
schoolControl.hidden = false;

const provinces = JSON.parse(document.querySelector('#region-directory').textContent);
const provinceChoice = document.querySelector('#province-choice');
const districtChoice = document.querySelector('#district-choice');
const regionPanels = document.querySelectorAll('[data-region]');
const areaSearch = document.querySelector('#area-search');
const welfareSearch = areaSearch.href;
const reportedDistricts = {
  '4159000000': 'hwaseong',
  '4159100000': 'hwaseong',
  '4159300000': 'hwaseong',
  '1144000000': 'mapo',
  '1135000000': 'nowon',
  '4481000000': 'yesan'
};

function showRegion() {
  const district = districtChoice.selectedOptions[0];
  const selected = Boolean(districtChoice.value);
  const report = reportedDistricts[districtChoice.value];
  for (const panel of regionPanels) {
    panel.hidden = !selected || (panel.dataset.region !== report && panel.dataset.region !== 'other');
  }
  if (!selected) return;

  const provinceName = provinceChoice.selectedOptions[0].text;
  const place = provinceName === district.text ? provinceName : provinceName + ' ' + district.text;
  document.querySelector('#area-heading').textContent = place + ' 아동급식';
  const destination = new URL(welfareSearch);
  destination.searchParams.set('sidoCd', provinceChoice.value);
  destination.searchParams.set('sggCd', districtChoice.value);
  areaSearch.href = destination.href;
  areaSearch.textContent = '복지로에서 ' + place + ' 아동급식 찾기 ↗';
}

function loadDistricts() {
  const province = provinces.find(([code]) => code === provinceChoice.value);
  const districts = province ? province[2] : [];
  districtChoice.replaceChildren(new Option('시·군·구 선택', ''));
  for (const [code, name] of districts) districtChoice.add(new Option(name, code));
  districtChoice.disabled = !districts.length;
  if (districts.length === 1) districtChoice.value = districts[0][0];
  showRegion();
}

for (const [code, name] of provinces) provinceChoice.add(new Option(name, code));
provinceChoice.addEventListener('change', loadDistricts);
districtChoice.addEventListener('change', showRegion);
window.addEventListener('pageshow', () => {
  const restored = districtChoice.value;
  loadDistricts();
  if (restored && Array.from(districtChoice.options).some(option => option.value === restored)) {
    districtChoice.value = restored;
    showRegion();
  }
});
loadDistricts();
document.querySelector('#region-controls').hidden = false;
