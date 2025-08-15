// ===== script.js (precise planner + dashboard) =====
(function(){
  const STORAGE_KEY = 'mgcp_projects_v5_precise';
  const TEAMS_KEY = 'mgcp_teams_v5_precise';

  function getCSS(varName){
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  let teams = [
    { id:'gypsum', name:'Gypsum Team', color:getCSS('--team-gypsum') || '#1abc9c' },
    { id:'paint', name:'Gypsum Paint Team', color:getCSS('--team-paint') || '#f39c12' },
    { id:'wiring', name:'Wiring Team', color:getCSS('--team-wiring') || '#9b59b6' },
    { id:'ac', name:'AC Team', color:getCSS('--team-ac') || '#3498db' },
    { id:'plumbing', name:'Plumbing Team', color:getCSS('--team-plumbing') || '#e67e22' },
    { id:'other', name:'Other', color:getCSS('--team-other') || '#7f8c8d' },
  ];
  let projects = [];

  function loadAll(){
    try{
      const p = localStorage.getItem(STORAGE_KEY);
      projects = p ? JSON.parse(p) : [];
    }catch{ projects = []; }
    try{
      const t = localStorage.getItem(TEAMS_KEY);
      if(t){ const parsed = JSON.parse(t); if(Array.isArray(parsed)) teams = parsed; }
    }catch{}
  }
  function saveAll(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    localStorage.setItem(TEAMS_KEY, JSON.stringify(teams));
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    loadAll();
    const page = document.body.dataset.page;
    if(page==='planner') initPlanner();
    if(page==='dashboard') initDashboard();
  });

  // ===== Planner =====
  function initPlanner(){
    if(projects.length===0){
      const today = new Date(); const tomorrow = new Date(today); tomorrow.setDate(today.getDate()+1);
      projects.push({
        id: generateUUID(),
        name: 'Default Project',
        areas: [{
          id: generateUUID(),
          name: 'Area A',
          tasks: [{
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(today),
            endDate: formatDateDMY(tomorrow),
            notes: '',
            completed: false
          }]
        }]
      });
      saveAll();
    }

    const projectSelect = document.getElementById('project-select');
    const btnNewProject = document.getElementById('btn-new-project');
    const btnDeleteProject = document.getElementById('btn-delete-project');
    const areasContainer = document.getElementById('areas-container');
    const btnAddArea = document.getElementById('btn-add-area');
    const btnDownload = document.getElementById('btn-download');
    const btnGanttView = document.getElementById('btn-gantt-view');
    const btnLegendView = document.getElementById('btn-legend-view');
    const legendContainer = document.getElementById('legend-container');
    const teamLegendList = document.getElementById('team-legend-list');
    const btnAddTeam = document.getElementById('btn-add-team');
    const ganttPlanner = document.getElementById('gantt-planner');

    let currentProjectId = projects[0].id;
    let saveDebounced = debounce(saveAll, 400);

    function renderProjectSelect(){
      projectSelect.innerHTML='';
      projects.forEach(p=>{
        const opt = document.createElement('option');
        opt.value = p.id; opt.textContent = p.name;
        if(p.id===currentProjectId) opt.selected = true;
        projectSelect.appendChild(opt);
      });
    }

    function renderAreas(){
      areasContainer.innerHTML='';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project) return;

      project.areas.forEach(area=>{
        const areaDiv = document.createElement('div');
        areaDiv.className='area card';
        areaDiv.dataset.areaId = area.id;

        const h = document.createElement('div');
        h.className='area-header';
        const name = document.createElement('input');
        name.className='area-name';
        name.value = area.name;
        name.placeholder='Area name';
        name.addEventListener('input', ()=>{ area.name = name.value; saveDebounced(); renderPlannerGantt(); });

        const delBtn = document.createElement('button');
        delBtn.className='btn btn-danger';
        delBtn.textContent='Delete Area';
        delBtn.onclick = ()=>{
          if(confirm('Delete this area?')){
            const project = projects.find(p=>p.id===currentProjectId);
            project.areas = project.areas.filter(a=>a.id!==area.id);
            saveAll(); renderAreas(); renderPlannerGantt();
          }
        };

        h.appendChild(name); h.appendChild(delBtn);
        areaDiv.appendChild(h);

        const table = document.createElement('table');
        table.className='task-list';
        table.innerHTML = `
          <thead><tr>
            <th>Team</th><th>Start Date</th><th>End Date</th><th>Notes</th><th>Completed</th><th>Delete</th>
          </tr></thead>
          <tbody></tbody>`;
        const tbody = table.querySelector('tbody');

        area.tasks.forEach(task=> tbody.appendChild(buildTaskRow(area, task)) );

        areaDiv.appendChild(table);

        const addTask = document.createElement('button');
        addTask.className='btn btn-secondary';
        addTask.textContent='Add New Task';
        addTask.onclick = ()=>{
          const today = new Date(); const end = new Date(today); end.setDate(today.getDate()+1);
          const t = {
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(today),
            endDate: formatDateDMY(end),
            notes:'',
            completed:false
          };
          area.tasks.push(t); saveAll(); renderAreas(); renderPlannerGantt();
        };
        areaDiv.appendChild(addTask);

        areasContainer.appendChild(areaDiv);
      });
    }

    function buildTaskRow(area, task){
      const tr = document.createElement('tr');

      // Team select + custom
      const tdTeam = document.createElement('td');
      const sel = document.createElement('select');
      teams.forEach(tm=>{
        const o = document.createElement('option');
        o.value = tm.id; o.textContent = tm.name;
        if(task.team===tm.id) o.selected=true;
        sel.appendChild(o);
      });
      const custom = document.createElement('input');
      custom.type='text'; custom.placeholder='Enter custom team name'; custom.className='input';
      custom.style.display = (task.team==='other') ? 'block' : 'none';
      if(task.teamNameCustom) custom.value = task.teamNameCustom;

      sel.onchange = ()=>{
        task.team = sel.value;
        if(sel.value==='other'){ custom.style.display='block'; }
        else { custom.style.display='none'; task.teamNameCustom=''; }
        saveAll(); renderPlannerGantt();
      };
      custom.oninput = ()=>{ task.teamNameCustom = custom.value; saveDebounced(); renderPlannerGantt(); };

      tdTeam.appendChild(sel); tdTeam.appendChild(custom);
      tr.appendChild(tdTeam);

      // Dates
      const tdS = document.createElement('td');
      const iS = document.createElement('input'); iS.type='date'; iS.value = toISODate(task.startDate);
      iS.onchange = ()=>{ task.startDate = fromISODate(iS.value); saveDebounced(); renderPlannerGantt(); };
      tdS.appendChild(iS); tr.appendChild(tdS);

      const tdE = document.createElement('td');
      const iE = document.createElement('input'); iE.type='date'; iE.value = toISODate(task.endDate);
      iE.onchange = ()=>{ task.endDate = fromISODate(iE.value); saveDebounced(); renderPlannerGantt(); };
      tdE.appendChild(iE); tr.appendChild(tdE);

      // Notes
      const tdN = document.createElement('td');
      const iN = document.createElement('input'); iN.type='text'; iN.value = task.notes || ''; iN.placeholder='Optional notes';
      iN.oninput = ()=>{ task.notes = iN.value; saveDebounced(); };
      tdN.appendChild(iN); tr.appendChild(tdN);

      // Completed
      const tdC = document.createElement('td');
      const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = !!task.completed;
      chk.onchange = ()=>{ task.completed = chk.checked; saveDebounced(); };
      tdC.appendChild(chk); tr.appendChild(tdC);

      // Delete
      const tdD = document.createElement('td');
      const del = document.createElement('button'); del.className='btn btn-danger delete-task'; del.textContent='Delete';
      del.onclick = ()=>{
        if(confirm('Delete this task?')){
          area.tasks = area.tasks.filter(t=>t.id!==task.id);
          saveAll(); renderAreas(); renderPlannerGantt();
        }
      };
      tdD.appendChild(del); tr.appendChild(tdD);

      return tr;
    }

    function renderLegend(){
      teamLegendList.innerHTML='';
      teams.forEach(tm=>{
        const li = document.createElement('li');
        const color = document.createElement('input'); color.type='color'; color.value = tm.color;
        color.oninput = ()=>{ tm.color = color.value; saveAll(); renderPlannerGantt(); };
        const name = document.createElement('input'); name.type='text'; name.value = tm.name;
        name.oninput = ()=>{ tm.name = name.value; saveDebounced(); };
        const del = document.createElement('button'); del.className='btn btn-danger'; del.textContent='Delete';
        del.disabled = (tm.id==='gypsum' || tm.id==='paint' || tm.id==='other');
        del.title = del.disabled ? 'Default team cannot be deleted' : 'Delete team';
        del.onclick = ()=>{
          if(confirm('Delete this team? Tasks using it will switch to Other.')){
            teams = teams.filter(t=>t.id!==tm.id);
            projects.forEach(p=>p.areas.forEach(a=>a.tasks.forEach(t=>{ if(t.team===tm.id) t.team='other'; })));
            saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
          }
        };
        li.appendChild(color); li.appendChild(name); li.appendChild(del);
        teamLegendList.appendChild(li);
      });
    }

    function renderPlannerGantt(){
      ganttPlanner.innerHTML = '<h2>Project Timeline (by Team)</h2>';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project) return;

      const allTasks = [];
      project.areas.forEach(a=> a.tasks.forEach(t=> allTasks.push({...t, areaName:a.name})) );

      // if no tasks, show a 14-day window starting today for empty grid
      let minDate, maxDate;
      if(allTasks.length){
        const starts = allTasks.map(t=>parseDateDMY(t.startDate)).filter(Boolean);
        const ends = allTasks.map(t=>parseDateDMY(t.endDate)).filter(Boolean);
        minDate = new Date(Math.min(...starts));
        maxDate = new Date(Math.max(...ends));
      }else{
        minDate = new Date(); maxDate = new Date(); maxDate.setDate(minDate.getDate()+13);
      }
      minDate.setHours(0,0,0,0); maxDate.setHours(0,0,0,0);
      const totalDays = diffDays(minDate, maxDate) + 1;
      const gridWidth = `calc(${totalDays} * var(--day-width))`;

      // Group by team key
      const byTeam = new Map();
      allTasks.forEach(t=>{
        const key = (t.team==='other' && t.teamNameCustom) ? 'other:' + t.teamNameCustom.toLowerCase() : t.team;
        if(!byTeam.has(key)) byTeam.set(key, []);
        byTeam.get(key).push(t);
      });

      // Build outer gantt: left col + scroll
      const ganttWrap = document.createElement('div'); ganttWrap.className='gantt';
      const leftHeader = document.createElement('div'); leftHeader.className='gantt-left';
      leftHeader.textContent = 'Team'; // header label
      const right = document.createElement('div'); right.className='gantt-right';
      const scroll = document.createElement('div'); scroll.className='gantt-scroll';

      // header rows inside scroll
      const monthsRow = document.createElement('div'); monthsRow.className='months-row';
      monthsRow.style.width = gridWidth;
      buildMonthCells(minDate, maxDate, monthsRow);

      const daysRow = document.createElement('div'); daysRow.className='days-row';
      daysRow.style.width = gridWidth;
      for(let i=0;i<totalDays;i++){
        const d = addDays(minDate, i);
        const cell = document.createElement('div'); cell.className='dcell'; cell.textContent = d.getDate();
        cell.title = d.toDateString();
        daysRow.appendChild(cell);
      }

      const rows = document.createElement('div'); rows.className='rows';

      // Render rows
      const keys = Array.from(byTeam.keys());
      if(keys.length===0){
        const empty = document.createElement('div');
        empty.className='row';
        const l = document.createElement('div'); l.className='label'; l.textContent='No tasks';
        const g = document.createElement('div'); g.className='grid'; g.style.width = gridWidth;
        // empty grid for visual
        for(let i=0;i<totalDays;i++){
          const slot = document.createElement('div'); slot.className='day-slot';
          g.appendChild(slot);
        }
        empty.appendChild(l); empty.appendChild(g);
        rows.appendChild(empty);
      } else {
        keys.forEach((key)=>{
          const tasks = byTeam.get(key);
          const row = document.createElement('div'); row.className='row';
          const label = document.createElement('div'); label.className='label';
          label.textContent = getTeamNameFromKey(key);
          const grid = document.createElement('div'); grid.className='grid';
          grid.style.width = gridWidth;

          // build per-day overlaps
          for(let i=0;i<totalDays;i++){
            const dayStart = addDays(minDate, i);
            const dayEnd = dayStart; // inclusive single day
            const onDay = tasks.filter(t=>{
              const s = parseDateDMY(t.startDate), e = parseDateDMY(t.endDate);
              if(!s||!e) return false;
              return s <= dayStart && e >= dayEnd;
            });
            const slot = document.createElement('div'); slot.className='day-slot';
            if(onDay.length){
              // Collect unique colors for this day
              const colors = Array.from(new Set(onDay.map(t=> getTeamColorFromKey(key))));
              const fill = document.createElement('span'); fill.className='day-fill';
              if(colors.length===1){
                fill.style.background = colors[0];
              }else{
                // split equally
                const stops = [];
                const step = 100 / colors.length;
                colors.forEach((c, idx)=>{
                  const a = (idx*step).toFixed(4)+'%';
                  const b = ((idx+1)*step).toFixed(4)+'%';
                  stops.push(`${c} ${a} ${b}`);
                });
                fill.style.background = `linear-gradient(to right, ${stops.join(', ')})`;
              }
              slot.appendChild(fill);
            }
            grid.appendChild(slot);
          }

          row.appendChild(label);
          row.appendChild(grid);
          rows.appendChild(row);
        });
      }

      scroll.appendChild(monthsRow);
      scroll.appendChild(daysRow);
      scroll.appendChild(rows);
      right.appendChild(scroll);
      ganttWrap.appendChild(leftHeader);
      ganttWrap.appendChild(right);
      ganttPlanner.appendChild(ganttWrap);
    }

    function getTeamNameFromKey(key){
      if(key.startsWith('other:')) return key.replace('other:','');
      const t = teams.find(x=>x.id===key);
      return t ? t.name : key;
    }
    function getTeamColorFromKey(key){
      if(key.startsWith('other:')) return teams.find(x=>x.id==='other')?.color || '#777';
      const t = teams.find(x=>x.id===key);
      return t ? t.color : '#777';
    }

    function buildMonthCells(minDate, maxDate, container){
      // iterate months intersecting [minDate, maxDate], create merged cells
      const start = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
      const end = new Date(maxDate.getFullYear(), maxDate.getMonth()+1, 0); // last day of max month
      let cursor = new Date(start);
      while(cursor <= end){
        const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
        const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth()+1, 0);
        const segStart = clampDate(monthStart, minDate, maxDate);
        const segEnd = clampDate(monthEnd, minDate, maxDate);
        const spanDays = diffDays(segStart, segEnd) + 1;
        const cell = document.createElement('div');
        cell.className='mcell';
        cell.style.width = `calc(${spanDays} * var(--day-width))`;
        const label = monthStart.toLocaleString(undefined, { month:'long', year:'numeric' });
        cell.textContent = label;
        container.appendChild(cell);
        cursor.setMonth(cursor.getMonth()+1);
      }
    }

    // Events
    btnNewProject.onclick = ()=>{
      const name = prompt('New project name?'); if(!name) return;
      const p = { id:generateUUID(), name:name.trim(), areas:[] };
      projects.push(p); currentProjectId = p.id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
    };
    btnDeleteProject.onclick = ()=>{
      if(!confirm('Delete current project?')) return;
      projects = projects.filter(p=>p.id!==currentProjectId);
      if(projects.length===0){
        projects.push({ id:generateUUID(), name:'Default Project', areas:[] });
      }
      currentProjectId = projects[0].id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
    };
    projectSelect.onchange = (e)=>{ currentProjectId = e.target.value; renderAreas(); renderPlannerGantt(); };
    btnAddArea.onclick = ()=>{
      const p = projects.find(x=>x.id===currentProjectId); if(!p) return;
      const nm = prompt('Area name?'); if(!nm) return;
      p.areas.push({ id:generateUUID(), name:nm.trim(), tasks:[] }); saveAll(); renderAreas(); renderPlannerGantt();
    };
    btnDownload.onclick = ()=> downloadPageAsImage('Planner.png');
    btnGanttView.onclick = ()=>{ document.getElementById('legend-container').classList.add('hidden'); btnLegendView.classList.remove('active'); btnGanttView.classList.add('active'); document.getElementById('areas-container').style.display='block'; document.getElementById('btn-add-area').style.display='inline-block'; document.getElementById('gantt-planner').style.display='block'; };
    btnLegendView.onclick = ()=>{ document.getElementById('legend-container').classList.remove('hidden'); btnGanttView.classList.remove('active'); btnLegendView.classList.add('active'); document.getElementById('areas-container').style.display='none'; document.getElementById('btn-add-area').style.display='none'; document.getElementById('gantt-planner').style.display='none'; };

    btnAddTeam.onclick = ()=>{
      const nm = prompt('New team name?'); if(!nm) return;
      const id = nm.toLowerCase().replace(/\s+/g,'-');
      if(teams.some(t=>t.id===id)){ alert('Team id already exists'); return; }
      const color = randomColor();
      teams.push({id, name:nm.trim(), color}); saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
    };

    function randomColor(){
      const letters='0123456789ABCDEF'; let c='#'; for(let i=0;i<6;i++){ c+=letters[Math.floor(Math.random()*16)]; } return c;
    }

    renderProjectSelect(); renderAreas(); renderLegend(); renderPlannerGantt();
  }

  // ===== Dashboard =====
  function initDashboard(){
    const container = document.getElementById('dashboard-container');
    const btnDownload = document.getElementById('btn-download-dashboard');

    if(!container) return;
    btnDownload.onclick = ()=> downloadPageAsImage('Dashboard.png');

    // collect tasks across all projects for gypsum & paint only
    const collected = {}; // teamKey -> [ task ]
    projects.forEach(p=>{
      p.areas?.forEach(a=>{
        a.tasks?.forEach(t=>{
          const nameNorm = (t.team==='other' && t.teamNameCustom) ? t.teamNameCustom.toLowerCase() : (t.team||'').toLowerCase();
          const isGypsum = nameNorm.includes('gypsum');
          const isPaint = nameNorm.includes('paint');
          if(!(isGypsum || isPaint)) return;
          const key = isGypsum ? `gypsum:${nameNorm}` : `paint:${nameNorm}`;
          if(!collected[key]) collected[key] = [];
          collected[key].push({...t, areaName:a.name, projectName:p.name, projectId:p.id});
        });
      });
    });

    const projectPalette = {};
    const palette = ['#1abc9c','#3498db','#9b59b6','#f39c12','#e74c3c','#27ae60','#16a085','#8e44ad','#c0392b','#2c3e50'];
    projects.forEach((p,i)=> projectPalette[p.id] = palette[i%palette.length]);

    const keys = Object.keys(collected);
    if(keys.length===0){
      const empty = document.createElement('p'); empty.textContent='No gypsum or paint tasks found.'; container.appendChild(empty); return;
    }

    keys.forEach(k=>{
      const tasks = collected[k];
      // compute window
      const dates = [];
      tasks.forEach(t=>{ const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate); if(s) dates.append ? dates.append(s) : dates.push(s); if(e) dates.push(e); });
      const min = new Date(Math.min.apply(null, dates));
      const max = new Date(Math.max.apply(null, dates));
      min.setHours(0,0,0,0); max.setHours(0,0,0,0);
      const totalDays = diffDays(min, max) + 1;
      const gridWidth = `calc(${totalDays} * var(--day-width))`;

      const section = document.createElement('section'); section.className='team-calendar';
      const h2 = document.createElement('h2'); h2.textContent = prettyTeamKey(k); section.appendChild(h2);

      // Build a gantt wrapper same as planner
      const wrap = document.createElement('div'); wrap.className='timeline-wrapper gantt';
      const left = document.createElement('div'); left.className='gantt-left'; left.textContent='';
      const right = document.createElement('div'); right.className='gantt-right';
      const scroll = document.createElement('div'); scroll.className='gantt-scroll';

      const monthsRow = document.createElement('div'); monthsRow.className='months-row'; monthsRow.style.width = gridWidth;
      buildMonthCells(min, max, monthsRow);

      const daysRow = document.createElement('div'); daysRow.className='days-row'; daysRow.style.width = gridWidth;
      for(let i=0;i<totalDays;i++){
        const d = addDays(min, i);
        const cell = document.createElement('div'); cell.className='dcell'; cell.textContent = d.getDate();
        cell.title = d.toDateString();
        daysRow.appendChild(cell);
      }

      const rows = document.createElement('div'); rows.className='rows';
      // One visual row per team section, since k is specific to team, but we visualise overlaps among projects via colors.
      const row = document.createElement('div'); row.className='row';
      const lbl = document.createElement('div'); lbl.className='label'; lbl.textContent = ''; // no label per row
      const grid = document.createElement('div'); grid.className='grid'; grid.style.width = gridWidth;

      // build per-day overlaps colored by project
      for(let i=0;i<totalDays;i++){
        const dayStart = addDays(min, i);
        const onDay = tasks.filter(t=>{
          const s = parseDateDMY(t.startDate), e = parseDateDMY(t.endDate); if(!s||!e) return false;
          return s <= dayStart && e >= dayStart;
        });
        const slot = document.createElement('div'); slot.className='day-slot';
        if(onDay.length){
          const colors = Array.from(new Set(onDay.map(t=> projectPalette[t.projectId] || '#666')));
          const fill = document.createElement('span'); fill.className='day-fill';
          if(colors.length===1){
            fill.style.background = colors[0];
          }else{
            const stops = [];
            const step = 100 / colors.length;
            colors.forEach((c, idx)=>{
              const a = (idx*step).toFixed(4)+'%';
              const b = ((idx+1)*step).toFixed(4)+'%';
              stops.push(`${c} ${a} ${b}`);
            });
            fill.style.background = `linear-gradient(to right, ${stops.join(', ')})`;
          }
          slot.appendChild(fill);
        }
        grid.appendChild(slot);
      }

      row.appendChild(lbl); row.appendChild(grid);
      rows.appendChild(row);

      scroll.appendChild(monthsRow); scroll.appendChild(daysRow); scroll.appendChild(rows);
      right.appendChild(scroll);
      wrap.appendChild(left); wrap.appendChild(right);
      section.appendChild(wrap);
      container.appendChild(section);
    });
  }

  function prettyTeamKey(k){
    const name = k.split(':')[1] || k;
    return name.split(/[-_]/).map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ');
  }

})();