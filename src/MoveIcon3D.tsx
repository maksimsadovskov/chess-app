import React from "react";
type Face = "U"|"D"|"F"|"B"|"L"|"R"|"M"|"E"|"S";
type Dir = 1 | -1;
const ML = (f: Face, d: Dir): string => d === -1 ? `${f}'` : `${f}`;

export default function MoveIcon3D({ face, dir }: { face: Face; dir: Dir }) {
  const VW = 100, VH = 105;
  const A=[8,46],D_=[48,46],E_=[8,86],H_=[48,86];
  const B=[30,31],C=[70,31],F_=[30,71],G=[70,71];
  const j = (p: number[]) => p.join(",");
  const lp = (a: number[], b: number[], t: number): number[] =>
    [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];

  const gL: React.ReactElement[] = [];
  for (let i = 1; i <= 2; i++) {
    const t = i / 3;
    gL.push(<line key={`fv${i}`} x1={A[0]+(D_[0]-A[0])*t} y1={A[1]} x2={E_[0]+(H_[0]-E_[0])*t} y2={E_[1]} stroke="#555" strokeWidth={0.6}/>);
    gL.push(<line key={`fh${i}`} x1={A[0]} y1={A[1]+(E_[1]-A[1])*t} x2={D_[0]} y2={D_[1]+(H_[1]-D_[1])*t} stroke="#555" strokeWidth={0.6}/>);
    gL.push(<line key={`tv${i}`} x1={lp(A,B,t)[0]} y1={lp(A,B,t)[1]} x2={lp(D_,C,t)[0]} y2={lp(D_,C,t)[1]} stroke="#555" strokeWidth={0.6}/>);
    gL.push(<line key={`th${i}`} x1={lp(A,D_,t)[0]} y1={lp(A,D_,t)[1]} x2={lp(B,C,t)[0]} y2={lp(B,C,t)[1]} stroke="#555" strokeWidth={0.6}/>);
    gL.push(<line key={`rv${i}`} x1={lp(D_,H_,t)[0]} y1={lp(D_,H_,t)[1]} x2={lp(C,G,t)[0]} y2={lp(C,G,t)[1]} stroke="#555" strokeWidth={0.6}/>);
    gL.push(<line key={`rh${i}`} x1={lp(D_,C,t)[0]} y1={lp(D_,C,t)[1]} x2={lp(H_,G,t)[0]} y2={lp(H_,G,t)[1]} stroke="#555" strokeWidth={0.6}/>);
  }

  const mkA = (s: number[], e: number[]) => {
    const dx=e[0]-s[0],dy=e[1]-s[1],ln=Math.sqrt(dx*dx+dy*dy);
    const ux=dx/ln,uy=dy/ln,px=-uy,py=ux;
    return (<g><line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
      <polygon fill="#ff2200" points={`${j(e)} ${j([e[0]-ux*9+px*6,e[1]-uy*9+py*6])} ${j([e[0]-ux*9-px*6,e[1]-uy*9-py*6])}`}/></g>);
  };

  let hl="",hd=false;
  let aw: React.ReactElement|null = null;

  switch(face){
    case"R":{hl=[D_,C,G,H_].map(j).join(" ");const tp=lp(D_,C,.5),bt=lp(H_,G,.5);
      aw=dir===1?mkA(lp(bt,tp,.08),lp(bt,tp,.92)):mkA(lp(tp,bt,.08),lp(tp,bt,.92));break;}
    case"L":{hl=[A,E_,F_,B].map(j).join(" ");hd=true;const tp=lp(A,B,.5),bt=lp(E_,F_,.5);
      aw=dir===1?mkA(lp(tp,bt,.08),lp(tp,bt,.92)):mkA(lp(bt,tp,.08),lp(bt,tp,.92));break;}
    case"U":{hl=[A,B,C,D_].map(j).join(" ");const l=lp(A,B,.5),r=lp(D_,C,.5);
      aw=dir===1?mkA(lp(r,l,.08),lp(r,l,.92)):mkA(lp(l,r,.08),lp(l,r,.92));break;}
    case"D":{hl=[E_,H_,G,F_].map(j).join(" ");hd=true;const l=lp(E_,F_,.5),r=lp(H_,G,.5);
      aw=dir===1?mkA(lp(l,r,.08),lp(l,r,.92)):mkA(lp(r,l,.08),lp(r,l,.92));break;}
    case"F":{hl=[A,D_,H_,E_].map(j).join(" ");
      const cx=(A[0]+D_[0]+H_[0]+E_[0])/4,cy=(A[1]+D_[1]+H_[1]+E_[1])/4,r=13;
      aw=dir===1
        ?(<g><path d={`M${cx+r},${cy} A${r},${r} 0 1,1 ${cx},${cy+r}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx},${cy+r} ${cx+8},${cy+r-6} ${cx+6},${cy+r+7}`}/></g>)
        :(<g><path d={`M${cx},${cy+r} A${r},${r} 0 1,1 ${cx+r},${cy}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx+r},${cy} ${cx+r-6},${cy+8} ${cx+r+7},${cy+6}`}/></g>);break;}
    case"B":{hl=[B,C,G,F_].map(j).join(" ");hd=true;
      const cx=(B[0]+C[0]+G[0]+F_[0])/4,cy=(B[1]+C[1]+G[1]+F_[1])/4,r=11;
      aw=dir===1
        ?(<g><path d={`M${cx},${cy-r} A${r},${r} 0 1,0 ${cx-r},${cy}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx-r},${cy} ${cx-r+6},${cy-8} ${cx-r-7},${cy-6}`}/></g>)
        :(<g><path d={`M${cx-r},${cy} A${r},${r} 0 1,0 ${cx},${cy-r}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx},${cy-r} ${cx-8},${cy-r+6} ${cx+7},${cy-r-1}`}/></g>);break;}
    case"M":{const m1=lp(A,D_,1/3),m2=lp(A,D_,2/3),m3=lp(E_,H_,2/3),m4=lp(E_,H_,1/3);
      hl=[m1,m2,m3,m4].map(j).join(" ");const tp=lp(m1,m2,.5),bt=lp(m4,m3,.5);
      aw=dir===1?mkA(lp(tp,bt,.08),lp(tp,bt,.92)):mkA(lp(bt,tp,.08),lp(bt,tp,.92));break;}
    case"E":{const m1=lp(A,E_,1/3),m2=lp(D_,H_,1/3),m3=lp(D_,H_,2/3),m4=lp(A,E_,2/3);
      hl=[m1,m2,m3,m4].map(j).join(" ");const l=lp(m1,m4,.5),r=lp(m2,m3,.5);
      aw=dir===1?mkA(lp(l,r,.08),lp(l,r,.92)):mkA(lp(r,l,.08),lp(r,l,.92));break;}
    default:{hl=[A,D_,H_,E_].map(j).join(" ");
      const cx=(A[0]+D_[0]+H_[0]+E_[0])/4,cy=(A[1]+D_[1]+H_[1]+E_[1])/4,r=13;
      aw=dir===1
        ?(<g><path d={`M${cx+r},${cy} A${r},${r} 0 1,1 ${cx},${cy+r}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx},${cy+r} ${cx+8},${cy+r-6} ${cx+6},${cy+r+7}`}/></g>)
        :(<g><path d={`M${cx},${cy+r} A${r},${r} 0 1,1 ${cx+r},${cy}`} fill="none" stroke="#ff2200" strokeWidth={3.5} strokeLinecap="round"/>
          <polygon fill="#ff2200" points={`${cx+r},${cy} ${cx+r-6},${cy+8} ${cx+r+7},${cy+6}`}/></g>);break;}
  }

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width="100" height={Math.round(100*VH/VW)} style={{display:"block",margin:"0 auto"}}>
      <rect width={VW} height={VH} rx={6} fill="#1a1a2e"/>
      <text x={VW/2} y={16} textAnchor="middle" fill="#fff" fontSize={15} fontWeight="bold" fontFamily="sans-serif">{ML(face,dir)}</text>
      <polygon points={[A,E_,F_,B].map(j).join(" ")} fill="none" stroke="#333" strokeWidth={0.5} strokeDasharray="2,2"/>
      <polygon points={[E_,H_,G,F_].map(j).join(" ")} fill="none" stroke="#333" strokeWidth={0.5} strokeDasharray="2,2"/>
      <polygon points={[B,F_,G,C].map(j).join(" ")} fill="none" stroke="#333" strokeWidth={0.5} strokeDasharray="2,2"/>
      <polygon points={hl} fill="rgba(255,100,0,0.35)" stroke="#ff5500" strokeWidth={2} strokeDasharray={hd?"4,2":undefined}/>
      <polygon points={[A,D_,H_,E_].map(j).join(" ")} fill="rgba(180,180,180,0.12)" stroke="#999" strokeWidth={1.2}/>
      <polygon points={[A,B,C,D_].map(j).join(" ")} fill="rgba(180,180,180,0.08)" stroke="#999" strokeWidth={1.2}/>
      <polygon points={[D_,C,G,H_].map(j).join(" ")} fill="rgba(180,180,180,0.06)" stroke="#999" strokeWidth={1.2}/>
      {gL}{aw}
    </svg>);
}
