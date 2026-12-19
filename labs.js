const vietnamese = document.documentElement.lang === 'vi';
const localize = (vi, en) => vietnamese ? vi : en;
const graphLab = document.querySelector('.lab.graph');
const graphArea = graphLab.querySelector('.network');
const graphOptions = graphLab.querySelector('select');
const scanLab = document.querySelector('.lab.ocr');
const gradeField = scanLab.querySelector('input');
const questionSets = [
  [localize('Câu hỏi','Query'),localize('Học phần','Courses'),localize('Kế hoạch','Study plan'),localize('Đăng ký','Registration'),localize('Tiên quyết','Prerequisites'),localize('Lịch học','Timetable')],
  [localize('Câu hỏi','Query'),localize('Đào tạo','Program'),localize('Hồ sơ','Records'),localize('Tốt nghiệp','Graduation'),localize('Tín chỉ','Credits'),localize('Chứng chỉ','Certificates')]
];
const graphNotes = [
 localize('Vector · Màu sáng biểu thị các đoạn gần nghĩa với câu hỏi mẫu. Khoảng cách trong hình chỉ dùng để minh họa.','Vector · Highlighted passages are semantically close to the example query. Distances are illustrative.'),
 localize('Graph Search · Theo các cạnh từ một mục sang các mục liên quan để mở rộng ngữ cảnh cho câu trả lời.','Graph Search · Follow links from one item to related items to expand the context for an answer.'),
 localize('Tree Search · Theo nhánh được tô sáng từ chủ đề rộng xuống mục chi tiết trong một cấu trúc phân cấp mẫu.','Tree Search · Follow the highlighted branch from a broad topic to a specific item in an example hierarchy.')
];
const scanNotes = [
 localize('Đầu vào · Bảng minh họa đại diện cho một trang PDF hoặc ảnh bảng điểm.','Input · This example table stands in for a PDF page or transcript image.'),
 localize('Cấu trúc · Các khung làm nổi bật ranh giới từng ô và vị trí của ô trong bảng.','Structure · The outlines reveal individual cell boundaries and each cell’s position in the table.'),
 localize('Nhận dạng · Hiệu ứng quét minh họa bước đọc nội dung từng ô bằng SVTRv2.','Recognition · The scan illustrates SVTRv2 reading text from each cell.'),
 localize('Đối soát · Thử sửa điểm mẫu bên dưới để xem thay đổi trong bảng.','Review · Edit the sample grade below to update the reconstructed table.')
];
const layouts=[
 [[34,49],[50,22],[80,18],[53,64],[80,80],[19,83]],
 [[15,53],[36,23],[62,22],[52,60],[83,50],[78,83]],
 [[50,12],[26,45],[75,45],[15,82],[42,82],[79,82]]
];
const edges=[
 [[0,1],[0,3]],
 [[0,1],[1,3],[3,4],[1,2],[2,4],[3,5],[4,5]],
 [[0,1],[1,3],[0,2],[1,4],[2,5]]
];
let graphMode=0;
function drawNetwork(){
 graphArea.replaceChildren();
 const points=layouts[graphMode];
 const labels=[...questionSets[graphOptions.selectedIndex]];
 if(graphMode===2) labels[0]=localize('Học vụ','Academics');
 edges[graphMode].forEach(([from,to],i)=>{
  const [x,y]=points[from], [tx,ty]=points[to];
  const dx=(tx-x)*graphArea.clientWidth/100,dy=(ty-y)*graphArea.clientHeight/100;
  const line=document.createElement('i');
  line.className='edge'+(i<2?' lit':'');line.style.cssText='left:'+x+'%;top:'+y+'%;width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)';
  graphArea.append(line);
 });
 points.forEach(([x,y],i)=>{
  const node=document.createElement('span');
  node.className='vertex'+([0,1,3].includes(i)?' lit':'');
  node.style.left=x+'%';node.style.top=y+'%';node.style.animationDelay=i*35+'ms';node.textContent=labels[i];graphArea.append(node);
 });
}
function setStage(lab,index){
 lab.dataset.stage=index;
 lab.querySelectorAll('[data-step]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
 if(lab===graphLab){graphMode=index;drawNetwork()}else{scanLab.querySelector('.editgrade').hidden=index!==3}
 lab.querySelector('.explain').textContent=(lab===graphLab?graphNotes:scanNotes)[index];
}
for(const lab of [graphLab,scanLab]){
 lab.querySelectorAll('[data-step]').forEach((btn,i)=>btn.addEventListener('click',()=>setStage(lab,i)));
 setStage(lab,lab === graphLab ? 1 : 2);
}
gradeField.addEventListener('input',()=>{if(gradeField.value!==''&&gradeField.validity.valid)scanLab.querySelector('.samplegrade').textContent=gradeField.valueAsNumber.toFixed(1)});
new ResizeObserver(drawNetwork).observe(graphArea);
graphOptions.addEventListener('change',drawNetwork);
const meter=document.createElement('div');
meter.className='reading';meter.setAttribute('aria-hidden','true');document.querySelector('header').append(meter);
function progress(){meter.style.transform='scaleX('+Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')'}
addEventListener('scroll',progress,{passive:true});progress();
let heldVertex=null;
graphArea.addEventListener('pointerdown',e=>{
 const vertices=[...graphArea.querySelectorAll('.vertex')],index=vertices.indexOf(e.target);
 if(index<0)return;
 graphArea.setPointerCapture(e.pointerId);heldVertex={index,id:e.pointerId};graphArea.classList.add('rearranging');
});
graphArea.addEventListener('pointermove',e=>{
 if(!heldVertex||heldVertex.id!==e.pointerId)return;
 const rect=graphArea.getBoundingClientRect();
 layouts[graphMode][heldVertex.index]=[Math.max(15,Math.min(85,(e.clientX-rect.left)*100/rect.width)),Math.max(8,Math.min(92,(e.clientY-rect.top)*100/rect.height))];
 drawNetwork();
});
graphArea.addEventListener('lostpointercapture',()=>{heldVertex=null;graphArea.classList.remove('rearranging')});
