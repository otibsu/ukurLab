// A single visual source of truth for the currently selected instrument.
export const UI_VERSION='2.4.0';
const TOOLS=new Set(['caliper','micrometer','dial','analog','digital']);
const METHODS=new Set(['outside','inside','depth']);
export function previewPath(tool,method){
  if(!TOOLS.has(tool))return null;
  const name=tool==='caliper'?'caliper-'+(METHODS.has(method)?method:'outside'):tool;
  return 'assets/preview/'+name+'.webp?v='+UI_VERSION;
}
export function visualKind(booting,activeTool,view){
  if(booting)return 'loading';
  return view?.ready&&view.tool===activeTool?'live':'fallback';
}
