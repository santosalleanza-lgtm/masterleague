/* MasterLeague Premium: tilt/parallax leves, entrada escalonada. */
(function(){'use strict';if(typeof document==='undefined')return;
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
var fine=matchMedia('(pointer: fine)').matches;
function decorate(root){var els=(root||document).querySelectorAll('.hero,.card,.match,.plan,.feat,.pain,.step,.extra,.stat,.cliente');Array.prototype.forEach.call(els,function(el,i){if(el.dataset.mlDone)return;el.dataset.mlDone='1';el.style.setProperty('--i',Math.min(i,12));if(!reduced)el.classList.add('reveal');if(el.matches('.comp-card,.highlight,.auth-card,.plan,.feat'))el.classList.add('tilt')})}
function tilt(el,e){var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.setProperty('--ry',(x*7).toFixed(2)+'deg');el.style.setProperty('--rx',(-y*6).toFixed(2)+'deg');el.style.setProperty('--px',(x*-18).toFixed(1)+'px');el.style.setProperty('--py',(y*-14).toFixed(1)+'px')}
function reset(el){['--rx','--ry','--px','--py'].forEach(function(p){el.style.removeProperty(p)})}
document.addEventListener('DOMContentLoaded',function(){decorate(document);
 if(!reduced&&fine){document.addEventListener('pointermove',function(e){var el=e.target.closest&&e.target.closest('.hero,.tilt');if(el)tilt(el,e)}, {passive:true});
 document.addEventListener('pointerout',function(e){var el=e.target.closest&&e.target.closest('.hero,.tilt');if(el&&!el.contains(e.relatedTarget))reset(el)},{passive:true});}
 var app=document.getElementById('app');if(app&&window.MutationObserver){var queued=false;new MutationObserver(function(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;decorate(app)})}).observe(app,{childList:true,subtree:false})}
});})();
