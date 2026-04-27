//thaiCalendar.js (FINAL PRO FIX POSITION COMPLETE)
//© 2026 Ledphong
//[Update 2026-04-27] + today circle + selected sync + dropdown sync

function thaiCalendar(selector){
  const el = document.querySelector(selector);
  if (!el) return;

  const MONTHS = [
    "มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน",
    "กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"
  ];

  let panel = null;
  let selected = null;
  let invalid = false;

  let resizeHandler = null;
  let scrollHandler = null;

  // ⭐ เพิ่มตัวแปร dropdown global (ไม่แก้ของเดิม)
  let ddMonth = null;
  let ddYear  = null;

  function isValidDate(d, m, yBE){
    const y = yBE - 543;
    const dt = new Date(y, m-1, d);
    return dt.getFullYear() === y &&
           dt.getMonth() === m-1 &&
           dt.getDate() === d;
  }

  function updateTitle(panel, m, yBE){
    const title = panel.querySelector(".cal-title");
    if (title){
      title.textContent = `${MONTHS[m-1]} ${yBE}`;
    }
  }

  function destroyPanel(){
    if (panel){
      panel.remove();
      panel = null;
    }
    if (resizeHandler){
      window.removeEventListener("resize", resizeHandler);
      resizeHandler = null;
    }
    if (scrollHandler){
      window.removeEventListener("scroll", scrollHandler, true);
      scrollHandler = null;
    }
  }

  // ---------------- DROPDOWN ----------------
  function makeDropdown(list, value, maxHeight=130){
    const wrap = document.createElement("div");
    wrap.style.position = "relative";

    const btn = document.createElement("button");
    btn.className = "btn btn-sm btn-outline-secondary";
    btn.style.minWidth = "82px";
    btn.style.display  = "flex";
    btn.style.justifyContent = "space-between";
    btn.style.alignItems = "center";

    const menu = document.createElement("div");
    Object.assign(menu.style,{
      position:"absolute",
      top:"100%",
      left:0,
      right:0,
      background:"#fff",
      border:"1px solid #ddd",
      borderRadius:"10px",
      boxShadow:"0 6px 18px rgba(0,0,0,.12)",
      marginTop:"4px",
      display:"none",
      maxHeight: maxHeight + "px",
      overflowY:"auto",
      zIndex:"10000",
    });

    list.forEach(item=>{
      const it = document.createElement("div");
      it.textContent = item.label;
      Object.assign(it.style,{
        padding:"6px 10px",
        cursor:"pointer"
      });
      it.onclick = ()=>{
        api.value = item.value;
        btn.firstChild.textContent = item.label;
        api.onChange && api.onChange(api.value);
        menu.style.display = "none";
      };
      menu.appendChild(it);
    });

    btn.appendChild(document.createTextNode(""));
    const arrow = document.createElement("span");
    arrow.textContent = "▾";
    btn.appendChild(arrow);

    btn.onclick = e=>{
      e.stopPropagation();
      menu.style.display = (menu.style.display==="block")?"none":"block";
    };

    document.addEventListener("click", ()=> menu.style.display="none");

    wrap.appendChild(btn);
    wrap.appendChild(menu);

    const api = {
      el: wrap,
      value,
      onChange:null,
      set(v){
        api.value = v;
        const found = list.find(i=>i.value==v);
        if (found) btn.firstChild.textContent = found.label;
      }
    };

    api.set(value);
    return api;
  }

  // ---------------- INPUT ----------------
  el.addEventListener("input", function () {
    let v = el.value.replace(/\D/g, "").slice(0, 8);

    let d = v.slice(0, 2),
        m = v.slice(2, 4),
        y = v.slice(4);

    if (m && +m > 12) m = "12";

    let maxDay = 31;

    if (m) {
      const mm = +m;
      if ([4, 6, 9, 11].includes(mm)) maxDay = 30;
      else if (mm === 2 && y.length === 4) {
        const yy = +y - 543;
        const leap = (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0;
        maxDay = leap ? 29 : 28;
      }
    }

    if (d && +d > maxDay) d = String(maxDay).padStart(2, "0");
    if (y.length > 4) y = y.slice(0, 4);

    el.value = [d, m, y].filter(Boolean).join("/");

    invalid = false;

    if (d.length < 2 || m.length < 2 || y.length < 4) {
      if (panel) panel.style.display = "none";
      return;
    }

    const dd = +d, mm = +m, yy = +y;

    if (!isValidDate(dd, mm, yy)) {
      invalid = true;
      if (panel) panel.style.display = "none";
      return;
    }

    selected = { d: dd, m: mm, y: yy };

    // ⭐ sync dropdown
    if (ddMonth && ddYear){
      ddMonth.set(mm);
      ddYear.set(yy);
    }

    if (panel){
      panel.style.display = "block";
      render(panel, mm, yy, el);
      positionCalendar();
    }
  });

  el.addEventListener("click", e=>{
    e.stopPropagation();
    destroyPanel();
    create(el);
  });

  document.addEventListener("click", destroyPanel);

  // ---------------- CREATE ----------------
  function create(input){
    const now = new Date();

    let m = now.getMonth()+1;
    let yBE = now.getFullYear()+543;

    if (input.value && input.value.includes("/")){
      const p = input.value.split("/");
      if (p.length === 3){
        m = parseInt(p[1],10);
        yBE = parseInt(p[2],10);
        selected = {
          d: parseInt(p[0],10),
          m: m,
          y: yBE
        };
      }
    }

    panel = document.createElement("div");

    panel.innerHTML = `
      <div class="d-flex justify-content-between mb-2 header-wrap">
        <button class="btn btn-sm btn-outline-primary prev">&lt;</button>
        <div class="dropdown-zone d-flex gap-1"></div>
        <button class="btn btn-sm btn-outline-primary next">&gt;</button>
      </div>
      <div class="body"></div>
    `;

    Object.assign(panel.style,{
      position:"absolute",
      zIndex:"9999",
      background:"#fff",
      padding:"10px",
      border:"1px solid #ccc",
      borderRadius:"10px",
      boxShadow:"0 6px 20px rgba(0,0,0,.2)",
      width:"265px"
    });

    document.body.appendChild(panel);

    // ===== DROPDOWN =====
    const zone = panel.querySelector(".dropdown-zone");

    const monthList = MONTHS.map((name,i)=>({label:name,value:i+1}));
    const yearList = [];
    for(let i=yBE-120;i<=yBE+10;i++){
      yearList.push({label:i,value:i});
    }

    ddMonth = makeDropdown(monthList, m);
    ddYear  = makeDropdown(yearList, yBE);

    zone.appendChild(ddMonth.el);
    zone.appendChild(ddYear.el);

    ddMonth.onChange = v=>{
      m = v;
      render(panel, m, yBE, input);
      positionCalendar();
    };

    ddYear.onChange = v=>{
      yBE = v;
      render(panel, m, yBE, input);
      positionCalendar();
    };

    // ===== SWIPE =====
    let sx=0, dx=0, dragging=false;

    panel.addEventListener("touchstart", e=>{
      sx = e.touches[0].clientX;
      dragging = true;
    });

    panel.addEventListener("touchmove", e=>{
      if (!dragging) return;
      dx = e.touches[0].clientX - sx;
    });

    panel.addEventListener("touchend", ()=>{
      if (!dragging) return;
      dragging = false;

      if (Math.abs(dx) > 80){
        if (dx < 0) m++;
        else m--;

        if (m > 12){ m = 1; yBE++; }
        if (m < 1){ m = 12; yBE--; }

        ddMonth.set(m);
        ddYear.set(yBE);

        render(panel, m, yBE, input);
        positionCalendar();
      }
    });

    resizeHandler = () => positionCalendar();
    scrollHandler = () => positionCalendar();

    window.addEventListener("resize", resizeHandler);
    window.addEventListener("scroll", scrollHandler, true);

    positionCalendar();
    render(panel, m, yBE, input);

    panel.querySelector(".prev").onclick = e=>{
      e.stopPropagation();
      m--;
      if (m < 1){ m = 12; yBE--; }
      ddMonth.set(m);
      ddYear.set(yBE);
      render(panel, m, yBE, input);
      positionCalendar();
    };

    panel.querySelector(".next").onclick = e=>{
      e.stopPropagation();
      m++;
      if (m > 12){ m = 1; yBE++; }
      ddMonth.set(m);
      ddYear.set(yBE);
      render(panel, m, yBE, input);
      positionCalendar();
    };

    panel.addEventListener("click", e=>e.stopPropagation());
  }

  function positionCalendar(){
    if (!panel) return;

    const rect = el.getBoundingClientRect();

    let top  = rect.bottom + window.scrollY + 6;
    let left = rect.left   + window.scrollX;

    if (left + 240 > window.innerWidth){
      left = window.innerWidth - 250;
    }

    if (top + panel.offsetHeight > window.innerHeight + window.scrollY){
      top = rect.top + window.scrollY - panel.offsetHeight - 6;
    }

    panel.style.top  = top + "px";
    panel.style.left = left + "px";
  }

  function render(panel, month, yearBE, input){

    const body = panel.querySelector(".body");
    const yearAD = yearBE - 543;

    const first = new Date(yearAD, month-1, 1);
    const last  = new Date(yearAD, month, 0).getDate();

    const today = new Date();
    const tD = today.getDate();
    const tM = today.getMonth()+1;
    const tY = today.getFullYear()+543;

    let html = `
      <table class="table table-bordered table-sm text-center mb-0">
        <thead>
          <tr>
            <th>อา</th><th>จ</th><th>อ</th><th>พ</th><th>พฤ</th><th>ศ</th><th>ส</th>
          </tr>
        </thead>
        <tbody><tr>
    `;

    for (let i=0;i<first.getDay();i++) html+="<td></td>";

    for (let d=1; d<=last; d++){

      const isToday = d===tD && month===tM && yearBE===tY;
      const isSelected = selected && d===selected.d && month===selected.m && yearBE===selected.y;

      let style = `
        width:26px;height:26px;margin:0 auto;
        display:flex;justify-content:center;align-items:center;
        border-radius:50%;
      `;

      if (isToday){
        style += `background:yellow;border:2px solid red;color:red;`;
      }

      if (isSelected){
        style += `background:yellow;border:2px solid red;color:blue;`;
      }

      html += `
        <td class="date" data-day="${d}" style="cursor:pointer;padding:4px;">
          <div style="${style}">${d}</div>
        </td>
      `;

      if ((first.getDay()+d)%7===0) html+="</tr><tr>";
    }

    body.innerHTML = html+"</tr></tbody></table>";

    body.querySelectorAll(".date").forEach(td=>{
      td.onclick = ()=>{
        const day = parseInt(td.getAttribute("data-day"),10);

        selected = { d: day, m: month, y: yearBE };

        const dd = String(day).padStart(2,"0");
        const mm = String(month).padStart(2,"0");

        input.value = `${dd}/${mm}/${yearBE}`;

        destroyPanel();
        input.dispatchEvent(new Event("change"));
      };
    });
  }
}

window.thaiCalendar = thaiCalendar;
