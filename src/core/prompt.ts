import { analyzeSketch, buildGeometry } from './sketch';
import type { Stroke } from './types';

export const SYSTEM_PROMPT = `You are a 2D mechanical engineer. Given an existing machine extracted from sketch strokes, generate a compact mechanical control plan as JSON. No markdown or reasoning.
The runtime already has ALL bodies and base joints. Do NOT repeat the bodies array or base joints. Output only name, description, motors, weapons, and optional addJoints (NEW joints only).
Example output:
{"name":"投石车","description":"双轮驱动，长臂向城堡投射石弹。","motors":[{"bodyId":"wheel_id","speed":0.07}],"weapons":[{"bodyId":"beam_id","offsetX":80,"offsetY":-20,"speed":19,"angle":-0.3,"interval":2}],"addJoints":[]}
Use ONLY existing body IDs. name and description must be short Chinese text. Motors set angular velocity each frame: positive rolls a wheel RIGHT, negative LEFT, range -0.15..0.15. Drive the actual wheel IDs. Do not spin a chassis.
Coordinates: x right, y down, floor y=530, castle x=1080..1300. Weapons spawn physical stones from a mount body's local offsetX/offsetY (-300..300), with speed 3..28 pixels/frame, interval 0.8..8 seconds. World launch angle = mount body's angle + weapon angle. To hit castle from ground level use speed 18..20 and WORLD angle about -0.3. From a high arm at y=280, use speed 16..18 and WORLD angle about -0.1. Account for the mount's angle when choosing the weapon angle. Use a stable beam as mount. Only add weapons when user asks for shooting or throwing; <=2 weapons and <=8 motors.
Optional addJoints connect bodyA and bodyB at WORLD anchor x,y. A pin joint has length zero; provide only new connections that improve structural stability. Omit addJoints or use [] if base joints suffice. Preserve the user's drawn structure. Return one JSON object under 900 characters.`;

export function makePrompt(strokes: Stroke[], instruction: string): string {
  const features=analyzeSketch(strokes).map(({id,kind,material})=>({id,kind,material}));
  const base=buildGeometry(strokes);
  const rounded=JSON.stringify({bodies:base.bodies,joints:base.joints},(_key,value)=>typeof value==='number'?Math.round(value*100)/100:value);
  return `User intent: ${instruction.slice(0,1000)}\nExisting geometry: ${rounded}\nStroke roles: ${JSON.stringify(features)}\nReturn ONLY the compact control plan. Do not repeat bodies or existing joints.`;
}

