import type { Stroke } from '../types';
import type { SketchDocument } from './parts';
import { exampleSketch } from '../sketch';

export function starterDocument(id:string):SketchDocument {
  const strokes=exampleSketch(id);
  if(id!=='spider')return {revision:0,strokes,parts:[]};
  return {revision:0,strokes,parts:[
    {id:'frame',name:'六足底盘',role:'structure',strokeIds:['p1']},
    {id:'leftLegs',name:'左三足转子',role:'structure',strokeIds:['p2','p3','p4'],hinge:{partId:'frame',anchor:{x:250,y:395}},driveSpeed:.045},
    {id:'rightLegs',name:'右三足转子',role:'structure',strokeIds:['p5','p6','p7'],hinge:{partId:'frame',anchor:{x:390,y:395}},driveSpeed:.045},
    {id:'leftHub',name:'左轴心涂装',role:'decoration',strokeIds:['p8'],attachTo:'leftLegs'},
    {id:'rightHub',name:'右轴心涂装',role:'decoration',strokeIds:['p9'],attachTo:'rightLegs'},
  ]};
}

export function appearanceExample():SketchDocument {
  const pen=(id:string,coords:number[][]):Stroke=>({id,tool:'pen',material:'wood',points:coords.map(([x,y])=>({x,y}))});
  const wheel=(id:string,x:number):Stroke=>({id,tool:'wheel',material:'wood',points:Array.from({length:49},(_,i)=>({x:x+Math.cos(i/48*Math.PI*2)*40,y:488+Math.sin(i/48*Math.PI*2)*40}))});
  return {revision:0,parts:[],strokes:[
    pen('casing',[[260,340],[365,340],[365,380],[260,380],[260,340]]),
    pen('nose',[[365,340],[420,360],[365,380],[365,340]]),
    pen('chassis',[[200,425],[450,425],[450,455],[200,455],[200,425]]),wheel('rearWheel',250),wheel('frontWheel',400),
  ]};
}

/** Three drawings of the same two-part structure, used for appearance acceptance. */
export function separationExample(style=0): SketchDocument {
  const stroke=(id:string,points:number[][],material:Stroke['material']='wood'):Stroke=>({id,tool:'pen',material,points:points.map(([x,y])=>({x,y}))});
  const base=style===1?[
    stroke('base_a',[[200,455],[420,455]]),stroke('base_b',[[200,475],[420,475]]),
  ]:style===2?[
    stroke('base_a',[[200,455],[260,447],[320,455],[380,449],[420,455]]),stroke('base_b',[[200,475],[280,478],[350,472],[420,475]]),
  ]:[stroke('base_a',[[200,455],[420,455],[420,475],[200,475],[200,455]])];
  const payload=style===1?[
    stroke('load_a',[[270,335],[365,335]],'metal'),stroke('load_b',[[270,357],[365,357]],'metal'),
  ]:style===2?[
    stroke('load_a',[[270,335],[340,329],[365,345],[340,361],[270,357],[280,345],[270,335]],'metal'),
  ]:[stroke('load_a',[[270,335],[365,335],[365,357],[270,357],[270,335]],'metal')];
  const decoration=stroke('paint',[[300,342],[307,350],[325,340]],'stone');
  return {revision:0,strokes:[...base,...payload,decoration],parts:[
    {id:'base',name:'手绘底座',role:'structure',strokeIds:base.map(s=>s.id)},
    {id:'payload',name:'手绘载荷',role:'payload',strokeIds:payload.map(s=>s.id),attachTo:'base'},
    {id:'decoration',name:'载荷涂装',role:'decoration',strokeIds:['paint'],attachTo:'payload'},
  ]};
}
