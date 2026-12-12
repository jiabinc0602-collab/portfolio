import coursework from './data/coursework.json';

const year = document.querySelector('#academic-year');
const semester = document.querySelector('#semester');
const content = document.querySelector('#coursework-results');
const announcement = document.querySelector('#coursework-status');
const years = Object.keys(coursework);

function renderCourse({ code, title, summary, tools, source }) {
  const details = document.createElement('details');
  details.className = 'course';
  const heading = document.createElement('summary');
  const courseCode = document.createElement('span');
  courseCode.className = 'course-code';
  courseCode.textContent = code;
  const name = document.createElement('span');
  name.textContent = title;
  heading.append(courseCode, name);

  const body = document.createElement('div');
  body.className = 'course-description';
  const description = document.createElement('p');
  description.textContent = summary;
  body.append(description);

  if (tools?.length) {
    const technology = document.createElement('p');
    technology.className = 'course-tools';
    technology.textContent = `Tools include ${tools.join(', ')}`;
    body.append(technology);
  }

  const reference = document.createElement('a');
  reference.href = source;
  reference.textContent = 'Course source';
  reference.setAttribute('aria-label', `Stony Brook source for ${code}`);
  body.append(reference);
  details.append(heading, body);
  return details;
}

function renderCoursework() {
  const label = year.querySelector(':checked').value;
  const terms = coursework[label].filter(({ term }) => !semester.value || term === semester.value);
  const sections = terms.map(({ term, status, courses }) => {
    const section = document.createElement('section');
    section.className = 'course-term';
    const heading = document.createElement('h4');
    heading.textContent = term;
    section.append(heading);

    if (status) {
      const badge = document.createElement('p');
      badge.className = 'term-status';
      badge.textContent = status;
      section.append(badge);
    }

    section.append(...courses.map(renderCourse));
    return section;
  });

  content.replaceChildren(...sections);
  const count = terms.reduce((total, { courses }) => total + courses.length, 0);
  announcement.textContent = `Showing ${count} courses for ${semester.value || label}.`;
}

for (const label of years) {
  const option = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.className = 'visually-hidden';
  input.name = 'coursework-year';
  input.value = label;
  input.checked = label === years.at(-1);
  input.setAttribute('aria-controls', content.id);
  const text = document.createElement('span');
  text.textContent = label;
  option.append(input, text);
  year.append(option);
}

function selectYear() {
  const terms = coursework[year.querySelector(':checked').value];
  semester.replaceChildren(new Option('All semesters', ''), ...terms.map(({ term }) => new Option(term, term)));
  renderCoursework();
}
year.hidden = false;
semester.closest('label').hidden = false;
year.addEventListener('change', selectYear);
semester.addEventListener('change', renderCoursework);
selectYear();
