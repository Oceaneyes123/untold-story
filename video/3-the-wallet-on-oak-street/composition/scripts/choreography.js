import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, smoothstep, lerp, getWordSpeechState, getTalkEnvelope } from './math.js';
import { SPEECH_WINDOWS, WORD_TIMINGS } from './speech-data.js';
import { createNeutralPose, applyPose, applyWalkCycle, applyLookAt, setArm } from './pose-blender.js';
import { evaluateCameraShots } from './camera-director.js';

const SCENES = [{"id":1,"start":0.0,"end":7.02,"set":"ext","ward":"coat","pose":"crouchPickup"},{"id":2,"start":7.36,"end":13.42,"set":"apt","ward":"thermal","pose":"holdCard"},{"id":3,"start":14.24,"end":18.84,"set":"apt","ward":"thermal","pose":"holdCard"},{"id":4,"start":19.2,"end":24.38,"set":"ext","ward":"coat","pose":"hidden"},{"id":5,"start":25.16,"end":31.0,"set":"ext","ward":"coat","pose":"hidden"},{"id":6,"start":31.64,"end":40.86,"set":"ext","ward":"coat","pose":"walkEast"},{"id":7,"start":41.54,"end":44.3,"set":"ext","ward":"coat","pose":"awningStand"},{"id":8,"start":44.77,"end":50.81,"set":"ext","ward":"coat","pose":"awningStand"},{"id":9,"start":51.67,"end":55.94,"set":"ext","ward":"coat","pose":"hidden"},{"id":10,"start":56.78,"end":59.6,"set":"ext","ward":"coat","pose":"hidden"},{"id":11,"start":60.24,"end":68.22,"set":"ext","ward":"coat","pose":"walkEast"},{"id":12,"start":68.57,"end":72.45,"set":"ext","ward":"coat","pose":"walkEast"},{"id":13,"start":73.09,"end":78.63,"set":"ext","ward":"coat","pose":"hesitate"},{"id":14,"start":79.02,"end":82.5,"set":"ext","ward":"coat","pose":"lookAround"},{"id":15,"start":83.48,"end":85.12,"set":"ext","ward":"coat","pose":"hidden"},{"id":16,"start":85.9,"end":90.38,"set":"ext","ward":"coat","pose":"hesitate"},{"id":17,"start":90.73,"end":94.79,"set":"ext","ward":"coat","pose":"lookAround"},{"id":18,"start":95.71,"end":98.01,"set":"ext","ward":"coat","pose":"crouchPickup"},{"id":19,"start":98.61,"end":105.13,"set":"ext","ward":"coat","pose":"inspectWallet"},{"id":20,"start":105.61,"end":111.65,"set":"ext","ward":"coat","pose":"lookAround"},{"id":21,"start":112.03,"end":119.15,"set":"ext","ward":"coat","pose":"walkEast"},{"id":22,"start":119.59,"end":124.59,"set":"apt","ward":"coat","pose":"doorLock"},{"id":23,"start":124.85,"end":126.73,"set":"apt","ward":"thermal","pose":"coatChair"},{"id":24,"start":127.11,"end":131.27,"set":"apt","ward":"thermal","pose":"kitchenStand"},{"id":25,"start":131.27,"end":134.35,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":26,"start":135.03,"end":140.12,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":27,"start":140.72,"end":146.46,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":28,"start":147.24,"end":152.33,"set":"apt","ward":"thermal","pose":"holdCard"},{"id":29,"start":153.43,"end":157.05,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":30,"start":158.01,"end":162.69,"set":"apt","ward":"thermal","pose":"lookEntry"},{"id":31,"start":163.12,"end":167.96,"set":"apt","ward":"thermal","pose":"phoneType"},{"id":32,"start":168.8,"end":171.98,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":33,"start":172.41,"end":180.5,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":34,"start":181.25,"end":187.59,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":35,"start":188.41,"end":197.16,"set":"ext","ward":"coat","pose":"hidden"},{"id":36,"start":197.57,"end":204.63,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":37,"start":205.23,"end":213.07,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":38,"start":214.37,"end":223.87,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":39,"start":224.59,"end":231.05,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":40,"start":231.39,"end":236.11,"set":"apt","ward":"thermal","pose":"cardTilt"},{"id":41,"start":236.65,"end":241.49,"set":"apt","ward":"thermal","pose":"shock"},{"id":42,"start":242.0,"end":251.02,"set":"apt","ward":"thermal","pose":"shock"},{"id":43,"start":251.33,"end":260.79,"set":"apt","ward":"thermal","pose":"phoneStare"},{"id":44,"start":261.22,"end":266.52,"set":"apt","ward":"thermal","pose":"sideBySide"},{"id":45,"start":267.42,"end":271.32,"set":"apt","ward":"thermal","pose":"tableGrip"},{"id":46,"start":272.12,"end":278.2,"set":"apt","ward":"thermal","pose":"pace"},{"id":47,"start":278.78,"end":288.68,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":48,"start":289.04,"end":294.12,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":49,"start":294.76,"end":302.34,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":50,"start":302.56,"end":308.54,"set":"apt","ward":"thermal","pose":"cardTilt"},{"id":51,"start":309.48,"end":316.5,"set":"apt","ward":"thermal","pose":"cardTilt"},{"id":52,"start":316.8,"end":323.8,"set":"apt","ward":"thermal","pose":"cardTilt"},{"id":53,"start":324.48,"end":328.66,"set":"apt","ward":"thermal","pose":"cardTilt"},{"id":54,"start":329.92,"end":339.33,"set":"apt","ward":"thermal","pose":"shock"},{"id":55,"start":340.11,"end":343.95,"set":"apt","ward":"thermal","pose":"lookEntry"},{"id":56,"start":344.38,"end":349.42,"set":"apt","ward":"thermal","pose":"lookEntry"},{"id":57,"start":349.94,"end":354.5,"set":"apt","ward":"thermal","pose":"kitchenStand"},{"id":58,"start":355.09,"end":361.15,"set":"apt","ward":"thermal","pose":"windowBlinds"},{"id":59,"start":361.93,"end":365.37,"set":"ext","ward":"coat","pose":"hidden"},{"id":60,"start":365.86,"end":370.88,"set":"ext","ward":"coat","pose":"hidden"},{"id":61,"start":371.56,"end":379.83,"set":"ext","ward":"coat","pose":"hidden"},{"id":62,"start":380.22,"end":383.6,"set":"apt","ward":"thermal","pose":"wipeGlass"},{"id":62,"start":383.6,"end":387.82,"set":"ext","ward":"coat","pose":"hidden"},{"id":63,"start":388.48,"end":391.54,"set":"apt","ward":"thermal","pose":"pace"},{"id":64,"start":391.93,"end":398.55,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":65,"start":399.37,"end":402.47,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":66,"start":402.86,"end":411.98,"set":"market","ward":"coat","pose":"hidden"},{"id":67,"start":412.44,"end":423.82,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":68,"start":424.84,"end":431.43,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":69,"start":432.15,"end":435.31,"set":"apt","ward":"thermal","pose":"shock"},{"id":70,"start":436.07,"end":442.47,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":71,"start":443.29,"end":445.71,"set":"apt","ward":"thermal","pose":"tableGrip"},{"id":72,"start":446.35,"end":458.35,"set":"market","ward":"coat","pose":"hidden"},{"id":73,"start":458.79,"end":463.87,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":74,"start":464.28,"end":469.68,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":75,"start":470.44,"end":476.88,"set":"apt","ward":"thermal","pose":"frozen"},{"id":76,"start":477.33,"end":483.35,"set":"apt","ward":"thermal","pose":"frozen"},{"id":77,"start":484.35,"end":497.72,"set":"apt","ward":"thermal","pose":"frozen"},{"id":78,"start":497.99,"end":504.79,"set":"apt","ward":"thermal","pose":"shock"},{"id":79,"start":505.4,"end":515.1,"set":"apt","ward":"thermal","pose":"tableLean"},{"id":80,"start":516.08,"end":520.86,"set":"apt","ward":"thermal","pose":"shock"},{"id":81,"start":521.32,"end":530.86,"set":"apt","ward":"thermal","pose":"lookEntry"},{"id":82,"start":531.23,"end":537.71,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":83,"start":538.61,"end":545.08,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":84,"start":545.9,"end":556.3,"set":"ext","ward":"coat","pose":"hidden"},{"id":85,"start":557.18,"end":564.02,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":86,"start":564.66,"end":570.81,"set":"apt","ward":"thermal","pose":"phoneEarTense"},{"id":87,"start":571.67,"end":579.51,"set":"ext","ward":"coat","pose":"hidden"},{"id":88,"start":579.82,"end":587.02,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":89,"start":587.66,"end":597.43,"set":"apt","ward":"thermal","pose":"phoneEarTense"},{"id":90,"start":598.33,"end":606.77,"set":"apt","ward":"thermal","pose":"phoneEarTense"},{"id":91,"start":608.03,"end":614.35,"set":"ext","ward":"coat","pose":"hidden"},{"id":92,"start":614.81,"end":620.05,"set":"ext","ward":"coat","pose":"hidden"},{"id":93,"start":620.05,"end":627.01,"set":"market","ward":"hoodie","pose":"walkEast"},{"id":94,"start":627.31,"end":631.67,"set":"market","ward":"hoodie","pose":"tableLean"},{"id":95,"start":632.23,"end":640.51,"set":"apt","ward":"thermal","pose":"tableGrip"},{"id":96,"start":641.69,"end":648.75,"set":"apt","ward":"thermal","pose":"phoneEarTense"},{"id":97,"start":649.18,"end":656.3,"set":"apt","ward":"thermal","pose":"lungeWait"},{"id":98,"start":657.11,"end":661.35,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":99,"start":661.99,"end":670.67,"set":"apt","ward":"thermal","pose":"phoneEar"},{"id":100,"start":671.65,"end":676.97,"set":"apt","ward":"thermal","pose":"frozen"},{"id":101,"start":677.73,"end":686.51,"set":"ext","ward":"coat","pose":"hidden"},{"id":102,"start":686.96,"end":696.08,"set":"apt","ward":"thermal","pose":"hidden"},{"id":103,"start":696.7,"end":700.78,"set":"apt","ward":"thermal","pose":"hidden"}];

const CAM_SHOTS = [
  {"start":0,"pos":[-0.39,0.53,-1.88],"target":[0.19,0.19,-2.49],"fov":41,"roll":0,"trans":"cut","drift":[0.08,-0.025,-0.05],"targetDrift":[0,0,0]},
  {"start":2.74,"pos":[-1.28,1.45,-0.66],"target":[-0.2,0.96,-2.65],"fov":43,"roll":0,"trans":"cut","drift":[0.24,-0.22,-0.2],"targetDrift":[0,-0.28,0]},
  {"start":4.12,"pos":[0.93,0.58,-1.89],"target":[0.14,0.26,-2.48],"fov":44,"roll":0,"trans":"cut"},
  {"start":5.32,"pos":[-0.9,1.74,-0.64],"target":[-0.19,1.51,-2.67],"fov":42,"roll":0,"trans":"cut","drift":[0.1,0,-0.10],"targetDrift":[0,0.04,0]},
  {"start":7.36,"pos":[-0.18,1.49,0.8],"target":[-0.02,1.14,0.05],"fov":38,"roll":0,"trans":"cut","drift":[0.08,0,-0.09],"targetDrift":[0,0,0]},
  {"start":14.24,"pos":[0.11,1.38,0.68],"target":[0,1.13,0.12],"fov":31,"roll":0,"trans":"ease","drift":[-0.14,-0.05,-0.11],"targetDrift":[0,0,0]},
  {"start":17.2,"pos":[-0.12,1.22,0.58],"target":[-0.052,1.1,0.15],"fov":29,"roll":0,"trans":"cut","drift":[-0.015,0,-0.045],"targetDrift":[0,0,0]},
  {"start":19.2,"pos":[-13.5,2.1,0.0],"target":[4.0,1.5,-1.0],"fov":44,"roll":0,"trans":"cut","drift":[2.5,-0.1,0.0],"targetDrift":[0,0,0]},
  {"start":25.16,"pos":[-2.8,3.6,0.8],"target":[1.0,1.4,-2.0],"fov":40,"roll":0,"trans":"cut","drift":[0.6,-0.8,-0.2],"targetDrift":[0,0,0]},
  {"start":31.64,"pos":[-7.2,1.08,0.55],"target":[-7.2,1.35,-3.15],"fov":36,"roll":0,"trans":"cut","drift":[7.6,0.0,0.0],"targetDrift":[7.6,0.0,0.0]},
  {"start":41.54,"pos":[-2.4,1.55,-1.8],"target":[3.5,1.25,-0.8],"fov":42,"roll":0,"trans":"cut","drift":[0.6,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":44.77,"pos":[-0.8,1.92,-1.55],"target":[0.0,1.82,-3.35],"fov":36,"roll":0,"trans":"cut","drift":[0.65,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":51.67,"pos":[-11.5,5.2,3.8],"target":[-7.5,1.2,0.0],"fov":46,"roll":0,"trans":"cut","drift":[0.5,-1.1,-0.4],"targetDrift":[0,0,0]},
  {"start":56.78,"pos":[-2.0,1.6,-1.2],"target":[4.5,4.2,-7.2],"fov":42,"roll":0,"trans":"cut","drift":[2.4,0.3,0.0],"targetDrift":[0,0,0]},
  {"start":60.24,"pos":[-2.3,1.57,-1.52],"target":[-5.5,1.29,-5.63],"fov":43,"roll":0,"trans":"cut","drift":[0.32,0.02,-0.22],"targetDrift":[0,0,0]},
  {"start":68.57,"pos":[-1.6,0.52,-1.8],"target":[0.0,0.32,-3.4],"fov":38,"roll":0,"trans":"cut","drift":[1.1,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":73.09,"pos":[-0.36,0.62,-1.78],"target":[0.02,0.22,-2.54],"fov":38,"roll":0,"trans":"cut","drift":[0.08,-0.035,-0.05],"targetDrift":[0,0,0]},
  {"start":79.02,"pos":[0.0,1.98,-1.35],"target":[0.0,1.85,-3.35],"fov":38,"roll":0,"trans":"cut","drift":[0.15,0.0,-0.12],"targetDrift":[0,0,0]},
  {"start":83.48,"pos":[-0.5,1.6,-2.5],"target":[6.0,1.1,2.5],"fov":44,"roll":0,"trans":"cut","drift":[0.0,0.0,0.0],"targetDrift":[2.5,0.0,0.5]},
  {"start":85.9,"pos":[-0.85,1.88,-4.5],"target":[0.1,0.55,-3.2],"fov":38,"roll":0,"trans":"cut","drift":[0.4,-0.05,0.2],"targetDrift":[0,0,0]},
  {"start":90.73,"pos":[0.0,2.02,-1.75],"target":[0.0,1.9,-3.35],"fov":34,"roll":0,"trans":"cut","drift":[0.0,0.0,-0.22],"targetDrift":[0,0,0]},
  {"start":95.71,"pos":[-1.38,1.55,-0.3],"target":[-0.21,1.02,-2.66],"fov":43,"roll":0,"trans":"cut","drift":[0.17,-0.19,-0.06],"targetDrift":[0,-0.28,0]},
  {"start":97.23,"pos":[0.93,0.58,-1.89],"target":[0.14,0.29,-2.48],"fov":48,"roll":0,"trans":"cut"},
  {"start":98.61,"pos":[0.55,2.02,-1.25],"target":[0.0,1.82,-3.05],"fov":38,"roll":0,"trans":"cut","drift":[-0.15,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":100.8,"pos":[0.44,1.67,-1.55],"target":[0.32,1.41,-2.88],"fov":34,"roll":0,"trans":"cut","drift":[-0.12,0.01,-0.06],"targetDrift":[-0.04,0,0]},
  {"start":103.5,"pos":[0.35,1.88,-1.85],"target":[0.0,1.78,-3.1],"fov":34,"roll":0,"trans":"ease","transDur":0.45,"drift":[0.1,0.05,0.1],"targetDrift":[0,0,0]},
  {"start":105.61,"pos":[0.35,1.95,-1.45],"target":[0.0,1.82,-3.35],"fov":38,"roll":0,"trans":"ease","drift":[0.0,0.14,-0.1],"targetDrift":[0,0,0]},
  {"start":112.03,"pos":[4.0,1.8,-1.8],"target":[12.0,1.6,-4.2],"fov":42,"roll":0,"trans":"cut","drift":[4.5,1.8,1.2],"targetDrift":[0,0,0]},
  {"start":119.59,"pos":[1.7,1.78,0.25],"target":[3.6,1.55,-0.45],"fov":42,"roll":0,"trans":"cut","drift":[0.1,0.0,-0.25],"targetDrift":[0,0,0]},
  {"start":121.20,"pos":[3.53,1.39,-0.81],"target":[3.965,1.18,-0.38],"fov":34,"roll":0,"trans":"cut"},
  {"start":122.22,"pos":[2.73,1.55,-0.67],"target":[3.61,0.91,-1.30],"fov":39,"roll":0,"trans":"cut","drift":[0.03,-0.04,-0.08],"targetDrift":[0,0,0]},
  {"start":124.85,"pos":[1.95,1.45,1.75],"target":[3.45,0.88,1.15],"fov":36,"roll":0,"trans":"cut","drift":[0.15,-0.05,-0.1],"targetDrift":[0,0,0]},
  {"start":127.11,"pos":[-1.8,1.65,1.9],"target":[0.0,1.15,0.0],"fov":42,"roll":0,"trans":"ease","drift":[0.5,-0.05,-0.4],"targetDrift":[0,0,0]},
  {"start":131.27,"pos":[0.0,1.75,0.85],"target":[-0.35,0.83,-0.05],"fov":36,"roll":0,"trans":"cut","drift":[0.0,-0.25,-0.15],"targetDrift":[0,0,0]},
  {"start":135.03,"pos":[-0.3,1.45,0.52],"target":[-0.42,0.83,-0.08],"fov":30,"roll":0,"trans":"ease","drift":[0.14,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":140.72,"pos":[-0.08,1.75,0.65],"target":[-0.08,0.83,0.0],"fov":36,"roll":0,"trans":"cut","drift":[0.0,-0.14,-0.08],"targetDrift":[0,0,0]},
  {"start":147.24,"pos":[0.26,1.55,0.63],"target":[0.01,1.22,-0.03],"fov":30,"roll":0,"trans":"cut","drift":[-0.07,-0.05,-0.08],"targetDrift":[0,0,0]},
  {"start":151.574,"pos":[0.03,1.34,0.52],"target":[0.06,1.22,-0.05],"fov":28,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":153.43,"pos":[0.35,1.88,1.35],"target":[0.0,1.65,-0.45],"fov":38,"roll":0,"trans":"cut","drift":[0.0,0.0,-0.22],"targetDrift":[0,0,0]},
  {"start":158.01,"pos":[-1.2,1.78,0.9],"target":[0.6,1.62,-0.3],"fov":38,"roll":0,"trans":"ease","drift":[0.35,0.0,-0.2],"targetDrift":[0,0,0]},
  {"start":163.12,"pos":[0.0,1.58,1.15],"target":[0.0,1.18,-0.1],"fov":36,"roll":0,"trans":"cut","drift":[0.0,-0.1,-0.25],"targetDrift":[0,0,0]},
  {"start":168.8,"pos":[0.0,1.9,1.25],"target":[0.0,1.72,-0.45],"fov":36,"roll":0,"trans":"cut","drift":[0.0,0.0,-0.2],"targetDrift":[0,0,0]},
  {"start":172.41,"pos":[-1.05,1.85,1.35],"target":[0.0,1.52,-0.25],"fov":40,"roll":0,"trans":"cut","drift":[0.35,-0.08,-0.15],"targetDrift":[0,0,0]},
  {"start":175.4,"pos":[0.1,1.42,0.59],"target":[0,1.07,-0.04],"fov":29,"roll":0,"trans":"ease","drift":[0.02,-0.025,-0.06],"targetDrift":[0,0,0]},
  {"start":181.25,"pos":[0.02,1.25,0.36],"target":[0,1.064,-0.01],"fov":25,"roll":0,"trans":"cut"},
  {"start":185.2,"pos":[0.45,1.88,1.05],"target":[0.0,1.68,-0.45],"fov":35,"roll":0,"trans":"cut","drift":[-0.12,0.0,-0.1],"targetDrift":[0,0,0]},
  {"start":188.41,"pos":[-5.5,1.8,-1.0],"target":[-3.5,1.4,-5.0],"fov":40,"roll":0,"trans":"cut","drift":[2.2,0.0,-1.0],"targetDrift":[0,0,0]},
  {"start":197.57,"pos":[-0.35,1.42,0.68],"target":[0.0,1.08,-0.1],"fov":30,"roll":0,"trans":"cut","drift":[0.15,-0.05,-0.12],"targetDrift":[0,0,0]},
  {"start":205.23,"pos":[0.95,1.92,1.15],"target":[0.0,1.72,-0.45],"fov":39,"roll":0,"trans":"cut","drift":[-0.2,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":214.37,"pos":[-1.1,1.72,1.1],"target":[0.0,1.45,-0.2],"fov":38,"roll":0,"trans":"ease","drift":[0.45,-0.05,-0.25],"targetDrift":[0,0,0]},
  {"start":224.59,"pos":[0.0,1.55,1.05],"target":[0.05,0.88,-0.05],"fov":36,"roll":0,"trans":"cut","drift":[0.0,-0.22,-0.2],"targetDrift":[0,0,0]},
  {"start":231.39,"pos":[0.29,1.5,0.69],"target":[0.03,1.28,-0.05],"fov":33,"roll":0,"trans":"cut","drift":[-0.06,0.02,-0.06],"targetDrift":[0,0,0]},
  {"start":236.65,"pos":[-0.45,1.93,1.07],"target":[0,1.68,-0.46],"fov":34,"roll":0,"trans":"cut","drift":[0.09,0,-0.07],"targetDrift":[0,0,0]},
  {"start":240.907,"pos":[-0.11,1.3,0.48],"target":[0,1.22,-0.05],"fov":30,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":242.0,"pos":[0.65,1.78,1.15],"target":[-0.04,1.58,-0.45],"fov":32,"roll":0,"trans":"cut","drift":[-0.12,0.0,-0.12],"targetDrift":[0,0,0]},
  {"start":245.2,"pos":[0.75,1.86,1.55],"target":[0.0,1.48,-0.35],"fov":40,"roll":0,"trans":"ease","transDur":0.65,"drift":[-0.18,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":251.33,"pos":[0.55,1.85,1.05],"target":[0.0,1.55,-0.3],"fov":36,"roll":0,"trans":"whip","drift":[-0.15,-0.08,-0.15],"targetDrift":[0,0,0]},
  {"start":254.5,"pos":[0.0,1.28,0.5],"target":[0.0,1.02,-0.05],"fov":26,"roll":0,"trans":"ease","transDur":0.55,"drift":[0.0,0.02,-0.1],"targetDrift":[0,0,0]},
  {"start":261.22,"pos":[0.0,1.36,0.72],"target":[0.01,1.02,-0.02],"fov":30,"roll":0,"trans":"cut","drift":[0.14,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":267.42,"pos":[0.0,1.72,1.15],"target":[0.0,1.48,-0.35],"fov":36,"roll":0,"trans":"cut","drift":[0.0,0.08,-0.18],"targetDrift":[0,0,0]},
  {"start":272.12,"pos":[-1.3,1.72,1.6],"target":[-0.2,1.48,-0.4],"fov":38,"roll":0,"trans":"cut","drift":[0.5,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":278.78,"pos":[0.9,1.72,1.2],"target":[0.0,1.45,-0.2],"fov":38,"roll":0,"trans":"ease","drift":[-0.3,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":289.04,"pos":[0.0,1.88,1.35],"target":[0.0,1.65,-0.45],"fov":38,"roll":0,"trans":"ease","drift":[0.0,0.0,-0.2],"targetDrift":[0,0,0]},
  {"start":294.76,"pos":[0.0,1.68,0.52],"target":[0.0,0.825,-0.14],"fov":32,"roll":0,"trans":"cut","drift":[0.0,-0.14,-0.06],"targetDrift":[0,0,0]},
  {"start":302.56,"pos":[0.36,1.55,0.77],"target":[0.06,1.27,-0.05],"fov":34,"roll":0,"trans":"cut","drift":[-0.1,-0.025,-0.05],"targetDrift":[0,0,0]},
  {"start":305.5,"pos":[0.18,1.35,0.5],"target":[0.08,1.24,-0.05],"fov":26,"roll":0,"trans":"ease","transDur":0.5,"drift":[-0.05,0.0,-0.1],"targetDrift":[0,0,0]},
  {"start":309.48,"pos":[0.18,1.36,0.52],"target":[0.05,1.23,-0.05],"fov":29,"roll":0,"trans":"cut","drift":[-0.035,-0.03,-0.035],"targetDrift":[0,0,0]},
  {"start":313.2,"pos":[-0.45,1.88,1.15],"target":[0.0,1.7,-0.4],"fov":37,"roll":0,"trans":"cut","drift":[0.15,0.0,-0.12],"targetDrift":[0,0,0]},
  {"start":316.8,"pos":[0.17,1.34,0.52],"target":[0.09,1.23,-0.05],"fov":28,"roll":0,"trans":"cut","drift":[0.035,-0.03,0],"targetDrift":[0,0,0]},
  {"start":320.4,"pos":[0.85,1.78,1.25],"target":[0.0,1.48,-0.3],"fov":38,"roll":0,"trans":"cut","drift":[-0.22,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":324.48,"pos":[0.0,1.52,0.65],"target":[0.0,1.32,-0.1],"fov":28,"roll":0,"trans":"cut","drift":[0.0,-0.08,-0.12],"targetDrift":[0,0,0]},
  {"start":329.92,"pos":[-0.1,1.34,0.54],"target":[-0.015,1.22,-0.05],"fov":29,"roll":0,"trans":"cut","drift":[-0.035,-0.04,-0.03],"targetDrift":[0,0,0]},
  {"start":334.962,"pos":[-0.1,1.3,0.48],"target":[-0.018,1.185,-0.05],"fov":28,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":335.32,"pos":[-0.125,1.28,0.42],"target":[-0.015,1.185,-0.05],"fov":26,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":340.11,"pos":[-0.8,1.62,-0.2],"target":[3.45,1.05,1.15],"fov":38,"roll":0,"trans":"cut","drift":[0.4,-0.05,0.15],"targetDrift":[0,0,0]},
  {"start":344.38,"pos":[3.06,1.36,0.06],"target":[3.31,1.02,0.90],"fov":34,"roll":0,"trans":"cut"},
  {"start":349.94,"pos":[-2.4,1.75,2.3],"target":[0.8,1.18,0.0],"fov":44,"roll":0,"trans":"cut","drift":[-0.8,0.05,0.5],"targetDrift":[0,0,0]},
  {"start":355.09,"pos":[-1.05,1.92,1.7],"target":[-1.5,1.85,3.2],"fov":38,"roll":0,"trans":"ease","drift":[-0.2,0.0,0.4],"targetDrift":[0,0,0]},
  {"start":361.93,"pos":[-1.5,6.2,1.0],"target":[0.0,0.2,-1.0],"fov":42,"roll":0,"trans":"cut","drift":[0.2,-0.6,-0.4],"targetDrift":[0,0,0]},
  {"start":365.86,"pos":[-1.5,6.2,1.0],"target":[-4.5,1.2,-5.5],"fov":28,"roll":0,"trans":"cut","drift":[-0.4,-0.3,-0.8],"targetDrift":[0,0,0]},
  {"start":371.56,"pos":[-1.2,5.8,-0.5],"target":[0.5,1.34,4.3],"fov":36,"roll":0,"trans":"cut","drift":[0.15,-0.37,0.36],"targetDrift":[0,0,0]},
  {"start":380.22,"pos":[-0.85,1.82,1.85],"target":[-1.5,1.65,3.2],"fov":36,"roll":0,"trans":"cut","drift":[-0.18,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":383.6,"pos":[-0.8,4.8,0.0],"target":[1.5,0.85,3.6],"fov":34,"roll":0,"trans":"cut","drift":[0.35,-0.3,0.25],"targetDrift":[0,0,0]},
  {"start":388.48,"pos":[-1.4,1.25,1.85],"target":[-0.2,1.05,0.2],"fov":38,"roll":0,"trans":"cut","drift":[0.8,0.0,-0.8],"targetDrift":[0,0,0]},
  {"start":391.93,"pos":[0.35,1.62,0.75],"target":[0.0,0.85,0.1],"fov":36,"roll":0,"trans":"cut","drift":[-0.15,-0.18,-0.12],"targetDrift":[0,0,0]},
  {"start":399.37,"pos":[0.0,1.45,0.58],"target":[0.0,0.83,0.14],"fov":28,"roll":0,"trans":"ease","drift":[0.0,-0.08,-0.08],"targetDrift":[0,0,0]},
  {"start":402.86,"pos":[0.0,1.65,2.4],"target":[0.0,1.35,-0.8],"fov":38,"roll":0,"trans":"cut","drift":[0.0,-0.08,-0.4],"targetDrift":[0,0,0]},
  {"start":412.44,"pos":[-0.55,1.65,0.95],"target":[0.0,0.85,0.05],"fov":36,"roll":0,"trans":"cut","drift":[0.25,-0.12,-0.2],"targetDrift":[0,0,0]},
  {"start":415.6,"pos":[0.0,1.42,0.27],"target":[0.0,0.827,0.136],"fov":23,"roll":0,"trans":"cut","drift":[0.016,-0.045,0],"targetDrift":[0,0,0]},
  {"start":420.8,"pos":[0.75,1.78,1.15],"target":[0.0,1.48,-0.35],"fov":36,"roll":0,"trans":"cut","drift":[-0.18,0.0,-0.15],"targetDrift":[0,0,0]},
  {"start":424.84,"pos":[-0.65,1.75,1.05],"target":[0.0,1.48,-0.35],"fov":35,"roll":0,"trans":"cut","drift":[0.2,-0.05,-0.15],"targetDrift":[0,0,0]},
  {"start":427.6,"pos":[0.0,1.30,0.25],"target":[0.0,0.827,0.07],"fov":22,"roll":0,"trans":"cut","drift":[0.012,-0.035,0],"targetDrift":[0,0,0]},
  {"start":432.15,"pos":[0.0,1.78,1.05],"target":[0.0,1.72,-0.45],"fov":36,"roll":0,"trans":"cut","drift":[0.0,0.04,-0.15],"targetDrift":[0,0,0]},
  {"start":436.07,"pos":[0.0,1.24,0.24],"target":[0.0,0.827,0.066],"fov":19,"roll":0,"trans":"cut"},
  {"start":442.54,"pos":[0.54,1.86,1.16],"target":[0,1.69,-0.4],"fov":39,"roll":0,"trans":"cut","drift":[-0.12,0,-0.1],"targetDrift":[0,0,0]},
  {"start":443.29,"pos":[0.0,1.82,1.55],"target":[0.0,1.55,-0.35],"fov":38,"roll":0.12,"trans":"ease","drift":[0.0,0.0,0.25],"targetDrift":[0,0,0]},
  {"start":446.35,"pos":[0.34,1.59,0.7],"target":[0.65,1.15,-0.55],"fov":37,"roll":0,"trans":"cut","drift":[0.06,-0.09,-0.1],"targetDrift":[0,0,0]},
  {"start":458.79,"pos":[0.22,1.22,0.42],"target":[0.0,0.83,0.04],"fov":26,"roll":0,"trans":"cut","drift":[-0.12,0.0,-0.04],"targetDrift":[0,0,0]},
  {"start":464.28,"pos":[-0.025,1.34,0.292],"target":[0.0,0.827,0.217],"fov":21,"roll":0,"trans":"cut","drift":[0.022,-0.025,0],"targetDrift":[0,0,0]},
  {"start":470.44,"pos":[0,1.34,0.298],"target":[0,0.827,0.216],"fov":21,"roll":0,"trans":"cut"},
  {"start":476.84,"pos":[-2.1,1.75,2.2],"target":[0,1.25,-0.1],"fov":42,"roll":0,"trans":"cut","drift":[-0.2,0.04,0.24],"targetDrift":[0,0,0]},
  {"start":478.28,"pos":[-1.6,1.62,-0.4],"target":[-1.4,1.32,-2.5],"fov":41,"roll":0,"trans":"cut","drift":[0.3,-0.05,-0.23],"targetDrift":[0,0,0]},
  {"start":484.35,"pos":[0.9,2.25,1.4],"target":[0.0,0.85,0.0],"fov":38,"roll":0,"trans":"ease","drift":[-0.55,-0.45,-0.4],"targetDrift":[0,0,0]},
  {"start":490.85,"pos":[-0.84,1.93,1.14],"target":[0.01,1.67,-0.44],"fov":36,"roll":0,"trans":"cut","drift":[0.12,0,-0.11],"targetDrift":[0,0,0]},
  {"start":497.99,"pos":[0.55,1.32,0.72],"target":[0.22,0.85,0.05],"fov":32,"roll":0,"trans":"whip","drift":[-0.12,0.18,-0.12],"targetDrift":[0,0,0]},
  {"start":500.5,"pos":[-0.75,1.82,1.35],"target":[0.0,1.48,-0.35],"fov":36,"roll":0,"trans":"whip","drift":[0.12,0.0,0.15],"targetDrift":[0,0,0]},
  {"start":505.4,"pos":[0.35,1.48,0.355],"target":[0.36,0.84,0.09],"fov":28,"roll":0,"trans":"cut"},
  {"start":514.297,"pos":[0.35,1.38,0.29],"target":[0.36,0.84,0.07],"fov":24,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":515.24,"pos":[-1.05,1.94,1.55],"target":[0.1,1.48,-0.25],"fov":40,"roll":0,"trans":"cut","drift":[0.25,-0.12,-0.15],"targetDrift":[0,0,0]},
  {"start":516.08,"pos":[0.5,1.47,0.58],"target":[0.35,0.84,0.09],"fov":32,"roll":0,"trans":"cut","drift":[-0.1,-0.03,-0.06],"targetDrift":[0,0,0]},
  {"start":521.32,"pos":[-1.12,1.82,1.45],"target":[0.28,1.25,-0.2],"fov":43,"roll":0,"trans":"cut","drift":[0.2,-0.02,-0.14],"targetDrift":[0,0,0]},
  {"start":531.23,"pos":[0.86,1.38,0.55],"target":[0.36,0.87,0.03],"fov":39,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":534.27,"pos":[1.08,1.63,0.95],"target":[0.21,1.22,-0.21],"fov":42,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":535.06,"pos":[0.61,1.89,1.11],"target":[0.10,1.64,-0.45],"fov":38,"roll":0,"trans":"cut","drift":[-0.08,0,-0.10],"targetDrift":[0,0,0]},
  {"start":538.61,"pos":[0.75,1.88,0.65],"target":[0.05,1.75,-0.45],"fov":34,"roll":0,"trans":"ease","drift":[-0.18,0.0,0.1],"targetDrift":[0,0,0]},
  {"start":545.9,"pos":[-1.8,2.0,5.75],"target":[-0.45,1.48,2.4],"fov":45,"roll":0,"trans":"cut","drift":[0.28,-0.06,-0.22],"targetDrift":[0,0,0]},
  {"start":557.18,"pos":[0.74,1.86,0.62],"target":[0.09,1.71,-0.45],"fov":34,"roll":0,"trans":"cut"},
  {"start":564.66,"pos":[-0.95,1.85,0.85],"target":[0.0,1.62,-0.4],"fov":38,"roll":0,"trans":"ease","drift":[0.25,0.0,0.25],"targetDrift":[0,0,0]},
  {"start":571.67,"pos":[1.65,1.85,3.03],"target":[0.5,1.7,4.3],"fov":40,"roll":0,"trans":"cut","drift":[-0.14,0,0.05],"targetDrift":[0,0,0]},
  {"start":579.82,"pos":[-0.55,1.72,-0.75],"target":[0.0,0.88,0.05],"fov":36,"roll":0,"trans":"cut","drift":[0.2,-0.15,0.2],"targetDrift":[0,0,0]},
  {"start":587.66,"pos":[0.0,1.82,1.55],"target":[0.0,1.48,-0.25],"fov":38,"roll":0,"trans":"cut","drift":[0.0,0.08,-0.22],"targetDrift":[0,0,0]},
  {"start":598.33,"pos":[-0.44,1.86,0.76],"target":[0.0,1.72,-0.45],"fov":32,"roll":0,"trans":"cut"},
  {"start":608.03,"pos":[-0.48,0.7,2.93],"target":[0.5,0.32,4.3],"fov":40,"roll":0,"trans":"cut","drift":[0.3,0,0],"targetDrift":[0,0,0]},
  {"start":614.81,"pos":[-4.5,0.8,3.2],"target":[1.0,0.7,0.0],"fov":40,"roll":0,"trans":"cut","drift":[2.0,0.0,0.0],"targetDrift":[0,0,0]},
  {"start":620.05,"pos":[-0.85,1.72,2.5],"target":[0.0,1.48,-0.7],"fov":40,"roll":0,"trans":"cut","drift":[0.35,0.0,-0.8],"targetDrift":[0,0,0]},
  {"start":627.31,"pos":[-0.65,1.46,0.64],"target":[-0.55,1.03,-0.55],"fov":31,"roll":0,"trans":"cut","drift":[1.11,-0.09,-0.05],"targetDrift":[1.47,0,0]},
  {"start":631.32,"pos":[0.82,1.39,0.28],"target":[0.65,1.15,-0.52],"fov":33,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":632.23,"pos":[0.92,0.62,-1.73],"target":[0.14,0.37,-2.50],"fov":43,"roll":0,"trans":"cut"},
  {"start":636.28,"pos":[0.52,1.57,1.21],"target":[0,1.02,0.02],"fov":41,"roll":0,"trans":"cut","drift":[-0.1,0.22,-0.08],"targetDrift":[0,0.28,-0.06]},
  {"start":641.69,"pos":[0.0,1.88,1.2],"target":[0.0,1.72,-0.45],"fov":35,"roll":0,"trans":"cut","drift":[0.0,0.0,-0.2],"targetDrift":[0,0,0]},
  {"start":649.18,"pos":[-0.45,1.85,1.45],"target":[0.0,1.62,-0.4],"fov":38,"roll":0,"trans":"cut","drift":[0.15,0.0,0.35],"targetDrift":[0,0,0]},
  {"start":657.11,"pos":[0.78,1.92,0.66],"target":[0.19,1.76,-0.44],"fov":31,"roll":0,"trans":"cut","drift":[0.06,0.03,0.08],"targetDrift":[0,0,0]},
  {"start":661.99,"pos":[-1.8,1.72,1.9],"target":[0.4,1.25,0.0],"fov":42,"roll":0,"trans":"cut","drift":[-0.9,0.05,0.6],"targetDrift":[0,0,0]},
  {"start":671.65,"pos":[-0.19,1.74,0.55],"target":[-0.005,0.825,-0.075],"fov":31,"roll":0,"trans":"cut","drift":[0.2,-0.16,-0.1],"targetDrift":[0,0,0.14]},
  {"start":677.73,"pos":[-1.63,2.2,2.06],"target":[0.52,1.4,4.25],"fov":44,"roll":0,"trans":"cut","drift":[0.32,-0.1,0.29],"targetDrift":[0,0,0]},
  {"start":684.81,"pos":[0.18,1.99,2.37],"target":[0.46,1.9,4.3],"fov":34,"roll":0,"trans":"cut","drift":[0,0,0],"targetDrift":[0,0,0]},
  {"start":686.96,"pos":[0.24,1.76,1.44],"target":[0.57,1.01,-0.05],"fov":42,"roll":0,"trans":"cut","drift":[-0.17,0.08,0.19],"targetDrift":[0,0,0]},
  {"start":696.7,"pos":[0.11,1.84,1.62],"target":[0.53,1.02,-0.05],"fov":42,"roll":0,"trans":"ease","drift":[0,0.17,0.37],"targetDrift":[0,0,0]}
];

const IMPACT_SHAKES = [
  { start: 637.0, end: 637.30, amp: 0.012, freq: 34 },
];

const PHONE_BUZZES = [[498.50, 499.15], [505.50, 506.15], [516.50, 517.15], [518.10, 518.75], [519.70, 520.35], [523.50, 524.15]];
const BLINK_PERIOD = 4.3;
const ARM_DOWN = new Vector3(0, -1, 0);
const WALLET_ON_SIDEWALK = new Vector3(0.19, 0.155, -2.50);
const PHONE_ON_TABLE = new Vector3(0.36, 0.83, 0.08);
const PHONE_AT_EAR = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)),
);
const ACCEPT_CALL = 533.991;
const END_CALL = 657.805;
const FACE_REVEAL = 684.81;
const WALLET_RELEASE = 634.01;
const WALLET_LANDING = 634.51;

// Solve the existing two arm segments toward the edge of a hero prop.
function gripProp(arm, grip, side) {
  const { shoulder, elbow, hand } = arm;
  const reach = shoulder.parent.worldToLocal(grip).sub(shoulder.position);
  const upper = -elbow.position.y;
  const forearm = hand.position.length();
  const distance = clamp(reach.length(), 0.04, upper + forearm - 0.006);
  const along = reach.normalize();
  const bend = new Vector3(side * 0.36, -1, -0.13);
  bend.addScaledVector(along, -bend.dot(along)).normalize();
  const axial = (upper * upper + distance * distance - forearm * forearm) / (2 * distance);
  const elbowOffset = along.clone().multiplyScalar(axial).addScaledVector(bend, Math.sqrt(upper * upper - axial * axial));
  const wristOffset = along.multiplyScalar(distance).sub(elbowOffset);
  shoulder.quaternion.setFromUnitVectors(ARM_DOWN, elbowOffset.normalize());
  wristOffset.applyQuaternion(shoulder.quaternion.clone().invert()).normalize();
  elbow.quaternion.setFromUnitVectors(hand.position.clone().normalize(), wristOffset);
}

function getSceneAt(t) {
  let cur = SCENES[0];
  for (let i = 0; i < SCENES.length; i++) {
    if (t >= SCENES[i].start) cur = SCENES[i];
    else break;
  }
  return cur;
}

function buildPoseForScene(sc, t, talkEnv) {
  const p = createNeutralPose();
  const dt = Math.max(0, t - sc.start);
  const breathe = Math.sin(t * 2.1);

  // Base living micro-motion on every scene
  p.torsoRotX = breathe * 0.015;
  p.scaleY = 1 + breathe * 0.006;
  p.lidDroop = 0.14;

  if (sc.set === 'ext') {
    p.rootX = 0.0;
    p.rootY = 0.14;
    p.rootZ = -3.15;
  } else if (sc.set === 'apt') {
    p.rootX = 0.0;
    p.rootY = 0.0;
    p.rootZ = -0.48;
  } else {
    p.rootX = 0.0;
    p.rootY = 0.0;
    p.rootZ = 0.5;
  }

  switch (sc.pose) {
    case 'walkEast': {
      if (sc.id === 6) { p.rootX = -7.2 + dt * 0.85; p.rootRotY = Math.PI / 2; }
      else if (sc.id === 11) { p.rootX = -6.6 + dt * 0.7; p.rootRotY = Math.PI / 2; }
      else if (sc.id === 12) { p.rootX = -1.8 + Math.min(dt, 2.2) * 0.8; p.rootRotY = Math.PI / 2; }
      else if (sc.id === 21) { p.rootX = 4.0 + dt * 1.45; p.rootRotY = Math.PI / 2; }
      else if (sc.id === 93) { p.rootZ = 2.0 - dt * 0.55; p.rootRotY = Math.PI; }
      const step = sc.id === 6 ? [31.8, 0.58] : sc.id === 12 ? [68.6, 0.55] : [112.5, 0.52];
      applyWalkCycle(p, sc.id === 93 ? t : t - step[0], sc.id === 93 ? 5.8 : Math.PI / step[1]);
      p.headRotX = 0.12 + Math.sin(t * 1.8) * 0.04;
      p.headRotY = Math.sin(t * 0.9) * 0.12;
      break;
    }
    case 'crouchPickup': {
      const k = sc.id === 1
        ? smoothstep(2.74, 4.36, t) * (1 - smoothstep(4.56, 6.65, t))
        : sc.id === 95 ? 0.66
        : smoothstep(95.85, 97.46, t) * (1 - smoothstep(97.55, 98.61, t));
      p.rootX = -0.25;
      p.rootZ = -2.65;
      p.rootRotY = 0.42;
      p.pelvisY = lerp(0.92, 0.41, k);
      p.torsoRotX = lerp(0.06, 1.38, k);
      p.headRotX = lerp(0.16, 0.30, k);
      p.legLHipX = lerp(0, -1.15, k);
      p.legLKneeX = lerp(0, 1.75, k);
      p.legRHipX = lerp(0, -0.72, k);
      p.legRKneeX = lerp(0, 1.15, k);
      setArm(p, 'R', { lift: lerp(0.08, 1.05, k), out: 0.18, elbow: lerp(0.25, 0.12, k) });
      setArm(p, 'L', { lift: lerp(0.08, 0.35, k), out: 0.26, elbow: lerp(0.25, 0.75, k) });
      break;
    }
    case 'awningStand': {
      p.rootX = sc.id === 7 ? -1.8 : 0.0;
      p.rootZ = -3.35;
      p.rootRotY = 0.4;
      setArm(p, 'R', { lift: 0.55, out: 0.22, elbow: 1.1 });
      setArm(p, 'L', { lift: 0.1, out: 0.2, elbow: 0.35 });
      break;
    }
    case 'lookAround': {
      p.rootX = 0.0;
      p.rootZ = -3.35;
      p.headRotY = Math.sin(dt * 1.9) * 0.65;
      p.headRotX = -0.05;
      setArm(p, 'L', { lift: 0.12, out: 0.2, elbow: 0.35 });
      setArm(p, 'R', { lift: 0.12, out: 0.2, elbow: 0.35 });
      break;
    }
    case 'hesitate': {
      p.rootX = 0.0;
      p.rootZ = -3.25;
      p.torsoRotX = 0.18;
      p.headRotX = 0.35;
      setArm(p, 'L', { lift: 0.1, out: 0.2, elbow: 0.4 });
      setArm(p, 'R', { lift: 0.15, out: 0.22, elbow: 0.4 });
      break;
    }
    case 'doorLock': {
      p.rootX = 3.25;
      p.rootZ = -0.2;
      p.rootRotY = Math.PI / 2;
      setArm(p, 'R', { lift: 0.95, out: 0.25, elbow: 0.45 });
      setArm(p, 'L', { lift: 0.45 + Math.sin(dt * 3) * 0.15, out: 0.24, elbow: 0.5 });
      break;
    }
    case 'coatChair': {
      p.rootX = 2.65;
      p.rootZ = 0.55;
      p.rootRotY = 0.6;
      setArm(p, 'R', { lift: 0.7, out: 0.32, elbow: 0.5 });
      setArm(p, 'L', { lift: 0.6, out: 0.32, elbow: 0.5 });
      break;
    }
    case 'kitchenStand': {
      p.rootX = sc.id === 57 ? -0.45 - Math.min(dt, 2.0) * 0.3 : 0.0;
      p.rootZ = -0.58;
      p.torsoRotX = 0.06;
      setArm(p, 'L', { lift: 0.12, out: 0.22, elbow: 0.3 });
      setArm(p, 'R', { lift: 0.12, out: 0.22, elbow: 0.3 });
      break;
    }
    case 'tableLean': {
      p.rootX = 0.0;
      p.rootZ = sc.set === 'market' ? 0.85 : -0.52;
      p.torsoRotX = 0.24;
      p.headRotX = 0.32;
      setArm(p, 'L', { lift: 0.68, out: 0.24, elbow: 0.42 });
      setArm(p, 'R', { lift: 0.72, out: 0.24, elbow: 0.42 });
      break;
    }
    case 'inspectWallet': {
      p.torsoRotX = 0.08;
      p.headRotX = 0.20;
      const rollW = Math.sin(t * 1.8) * 0.16;
      setArm(p, 'L', { lift: 0.72, out: 0.22, sweep: -0.15, elbow: 0.85 });
      setArm(p, 'R', { lift: 1.05, out: 0.18, sweep: -0.25, elbow: 0.95 + rollW });
      break;
    }
    case 'holdCard':
    case 'cardTilt':
    case 'sideBySide': {
      p.torsoRotX = 0.12;
      p.headRotX = 0.22;
      if (sc.id === 2 || sc.id === 3) {
        p.rootZ = -0.35;
        p.torsoRotX = 0.29;
      }
      const tilt = Math.sin(t * 2.4) * 0.12;
      setArm(p, 'L', { lift: 0.92, out: 0.22, elbow: 0.85 + tilt });
      setArm(p, 'R', { lift: 0.95, out: 0.22, elbow: 0.85 - tilt });
      break;
    }
    case 'phoneType':
    case 'phoneStare': {
      p.torsoRotX = 0.14;
      p.headRotX = 0.28;
      const tap = sc.pose === 'phoneType' ? Math.sin(t * 22) * 0.08 : 0;
      setArm(p, 'L', { lift: 0.85, out: 0.2, elbow: 0.95 });
      setArm(p, 'R', { lift: 0.88, out: 0.2, elbow: 0.95 + tap });
      break;
    }
    case 'shock': {
      p.torsoRotX = -0.05;
      p.headRotX = 0.08;
      p.lidDroop = 0.02;
      p.browLY = 0.14;
      p.browRY = 0.14;
      setArm(p, 'L', { lift: 0.25, out: 0.26, elbow: 0.55 });
      setArm(p, 'R', { lift: 0.75, out: 0.22, elbow: 0.95 });
      break;
    }
    case 'pace': {
      const vx = Math.cos(dt * 1.4);
      p.rootX = Math.sin(dt * 1.4) * 0.55;
      p.rootRotY = vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
      applyWalkCycle(p, t, 5.2, false);
      p.headRotY = Math.sin(t * 2.1) * 0.25;
      p.browLZ = -0.15;
      p.browRZ = 0.15;
      break;
    }
    case 'lookEntry': {
      p.rootRotY = 0.95;
      p.headRotY = 0.45;
      setArm(p, 'L', { lift: 0.14, out: 0.22, elbow: 0.35 });
      setArm(p, 'R', { lift: 0.18, out: 0.22, elbow: 0.45 });
      break;
    }
    case 'windowBlinds':
    case 'wipeGlass': {
      p.rootX = -1.5;
      p.rootZ = 2.65;
      p.rootRotY = 0.1;
      const wipe = sc.pose === 'wipeGlass' ? Math.sin(dt * 5.5) * 0.28 : 0;
      setArm(p, 'L', { lift: 1.25, out: 0.22, elbow: 0.5 + wipe });
      setArm(p, 'R', { lift: 0.15, out: 0.22, elbow: 0.35 });
      break;
    }
    case 'tableGrip': {
      p.torsoRotX = 0.28;
      p.headRotX = 0.18;
      const grip = sc.id === 95 ? smoothstep(636.65, 637.40, t) : 1;
      setArm(p, 'L', { lift: lerp(0.46, 0.90, grip), out: 0.28, elbow: lerp(0.58, 0.28, grip) });
      setArm(p, 'R', sc.id === 95
        ? { lift: 1.48, out: 0.18, sweep: -0.35, elbow: 1.75 }
        : { lift: 0.78, out: 0.28, elbow: 0.3 });
      break;
    }
    case 'phoneEar':
    case 'phoneEarTense': {
      const lean = sc.id === 82 ? smoothstep(531.23, 533.5, t) * (1 - smoothstep(ACCEPT_CALL, 535.16, t)) : 0;
      p.pelvisY -= 0.16 * lean;
      p.rootZ += 0.17 * lean;
      p.torsoRotX = lerp(0.06, 0.60, lean);
      p.headRotZ = -0.05;
      const pickup = sc.id === 82 ? smoothstep(532.2, 535.28, t) : 1;
      setArm(p, 'R', {
        lift: lerp(0.62, 1.48, pickup), out: 0.18,
        sweep: lerp(0.23, -0.35, pickup), elbow: lerp(0.5, 1.75, pickup),
      });
      setArm(p, 'L', {
        lift: sc.pose === 'phoneEarTense' ? 0.65 : 0.12,
        out: 0.24,
        elbow: sc.pose === 'phoneEarTense' ? 0.75 : 0.3,
      });
      break;
    }
    case 'lungeWait': {
      p.rootZ = -0.36;
      p.torsoRotX = 0.16;
      setArm(p, 'R', { lift: 1.48, out: 0.18, sweep: -0.35, elbow: 1.75 });
      setArm(p, 'L', { lift: 1.15, out: 0.26, elbow: 0.35 });
      break;
    }
    case 'frozen':
    default: {
      p.torsoRotX = 0.04 + breathe * 0.016;
      p.rootRotY = Math.sin(t * 0.65) * 0.025;
      setArm(p, 'L', { lift: 0.12 + breathe * 0.015, out: 0.20, elbow: 0.28 });
      setArm(p, 'R', { lift: 0.12 + breathe * 0.015, out: 0.20, elbow: 0.28 });
      break;
    }
  }

  // Subtle nervous tremor in Acts III-IV
  if (sc.id >= 63 && sc.id <= 99) {
    p.armLShoulderZ -= Math.sin(t * 28.0) * 0.008;
    p.armRShoulderZ += Math.cos(t * 31.0) * 0.008;
  }

  // Story-driven facial expressions (brows, eyelids, subtle head micro-motion)
  if ([3, 32, 41, 42, 54, 61, 69, 78, 80, 85, 97].includes(sc.id)) {
    // Shock / disbelief: wide eyes, raised brows, slight head recoil
    p.browLY = 0.145;
    p.browRY = 0.145;
    p.browLZ = 0.12;
    p.browRZ = -0.12;
    p.lidDroop = 0.0;
    p.headRotY += Math.sin(t * 1.7) * 0.04;
  } else if ([86, 90, 96].includes(sc.id)) {
    // Desperate / pleading on phone: inner brows angled up, tense head tilt
    p.browLY = 0.125;
    p.browRY = 0.125;
    p.browLZ = 0.22;
    p.browRZ = -0.22;
    p.lidDroop = 0.12;
    p.headRotZ += Math.sin(t * 1.5) * 0.04;
  } else if ([8, 17, 29, 30, 45, 50, 52, 53, 68, 71, 95].includes(sc.id)) {
    // Furrowed brow / suspicion / intense focus
    p.browLY = 0.092;
    p.browRY = 0.092;
    p.browLZ = -0.20;
    p.browRZ = 0.20;
    p.lidDroop = 0.26;
    p.headRotY += Math.sin(t * 1.3) * 0.06;
  } else if ([13, 14, 20, 58, 62, 77].includes(sc.id)) {
    // Alert scanning / questioning
    p.browLY = 0.12;
    p.browRY = 0.105;
    p.browLZ = 0.06;
    p.browRZ = -0.10;
    p.headRotY += Math.sin(t * 2.0) * 0.14;
  } else {
    // Subtle living head micro-drift
    p.headRotY += Math.sin(t * 0.9) * 0.05;
  }

  p.torsoRotX += breathe * 0.009;
  p.headRotZ += Math.sin(t * 1.17) * 0.013;
  const blink = (t + 0.57) % BLINK_PERIOD;
  p.lidDroop = lerp(p.lidDroop, 0.9, smoothstep(4.10, 4.19, blink) * (1 - smoothstep(4.21, 4.29, blink)));
  return p;
}

export function updateSceneAtTime(t, { marcus, world, camera, scene, renderer, lights }) {
  const sc = getSceneAt(t);
  evaluateCameraShots(CAM_SHOTS, t, camera, IMPACT_SHAKES);

  // Brief mid-scene exterior flashback cuts inside Act II (Scenes 36 & 38) to break up interior stretches
  let activeSet = sc.set;
  let hideMarcusForFlashback = false;
  const walletDrop = sc.id === 95 && t < 636.28;
  const deadboltInsert = sc.id === 22 && t >= 121.20 && t < 122.22;
  if (sc.id === 36 && t < 200.8) {
    activeSet = 'ext';
    hideMarcusForFlashback = true;
    camera.position.set(-10.5 + (t - sc.start) * 0.6, 3.2, 2.2);
    camera.lookAt(-6.5, 1.0, -1.5);
  } else if (sc.id === 38 && t >= 216.2 && t <= 220.4) {
    activeSet = 'ext';
    hideMarcusForFlashback = true;
    camera.position.set(-2.5 + (t - 216.2) * 0.7, 0.85, -1.6);
    camera.lookAt(0.2, 0.35, -3.3);
  } else if (sc.id === 92 && t >= 617.2) {
    // Cut back inside dark apartment as passing car headlights sweep across closed Venetian blinds
    activeSet = 'apt';
    camera.position.set(-2.2, 1.72, 0.65);
    camera.lookAt(-0.7, 1.52, 2.2);
  } else if (walletDrop) {
    activeSet = 'ext';
  }

  // Set visibility
  world.extGroup.visible = activeSet === 'ext';
  world.aptGroup.visible = activeSet === 'apt';
  world.marketGroup.visible = activeSet === 'market';

  // Reset baseline exposure & lights deterministically before per-scene overrides
  if (renderer) renderer.toneMappingExposure = 1.04;
  if (lights.chin) lights.chin.intensity = 0.28;
  world.chairLight.intensity = sc.id === 56 ? 7.0 : sc.id === 23 ? 2.85 : 1.65;
  world.chairLight.position.set(2.45, 1.85, 0.75);
  if (sc.id === 22) {
    world.chairLight.intensity = 5.0;
    world.chairLight.position.set(3.05, 1.96, -0.94);
  }
  world.benchSpot.intensity = [1, 13, 18, 19, 95].includes(sc.id) ? 4.1 : 2.6;
  lights.rim.color.setHex(0x38bdf8);

  // Background & fog per set + story-beat lighting moods
  if (activeSet === 'ext') {
    scene.background.setHex(0x0b1220);
    scene.fog.color.setHex(0x0b1220);
    scene.fog.density = 0.036;
    lights.hemi.intensity = 1.27;
    lights.key.color.setHex(0xcbd5e1);
    lights.key.intensity = 1.25;
    lights.rim.intensity = 1.43;
    if (sc.id === 61 || sc.id === 101 && t < FACE_REVEAL) {
      lights.key.intensity = 0.37;
      lights.hemi.intensity = 0.55;
      lights.rim.intensity = 1.55;
    }
  } else if (activeSet === 'market') {
    scene.background.setHex(0x0b1420);
    scene.fog.color.setHex(0x0b1420);
    scene.fog.density = 0.025;
    lights.hemi.intensity = 1.15;
    lights.key.color.setHex(0xe0f2fe);
    lights.key.intensity = 1.5;
    lights.rim.intensity = 1.1;
  } else {
    // Apartment interior: shift ambiance across Acts II-IV to match emotional beats
    let bgHex = 0x06080f;
    let fogDens = 0.032;
    let hemiInt = 0.53;
    let keyHex = 0xfef08a;
    let keyInt = sc.id >= 24 ? 1.1 : 0.45;
    let rimHex = 0x38bdf8;
    let rimInt = 0.85;
    let kLightHex = 0xfde047;
    let kLightInt = sc.id >= 24 ? 5.0 : 0.25;

    if (sc.id === 2) {
      keyInt = 0.95;
      kLightInt = 2.6;
    } else if ((sc.id >= 32 && sc.id <= 37) || sc.id === 43 || sc.id === 44) {
      // Cold cyan phone-screen chill ("the kitchen felt a few degrees colder")
      bgHex = 0x050b18;
      hemiInt = 0.34;
      keyHex = 0x7dd3fc;
      keyInt = 0.85;
      rimHex = 0x22d3ee;
      rimInt = 1.45;
      kLightHex = 0xbae6fd;
      kLightInt = 3.2;
    } else if (sc.id >= 41 && sc.id <= 45) {
      // High-contrast shock & heartbeat pulse
      bgHex = 0x04050a;
      fogDens = 0.044;
      hemiInt = 0.34;
      keyInt = 1.25;
      const hb = sc.id === 45 ? 0.5 + 0.5 * Math.sin(t * 9.0) : 0;
      rimHex = sc.id === 45 ? 0xf97316 : 0x60a5fa;
      rimInt = 0.9 + hb * 1.1;
    } else if (sc.id === 47) {
      // IT-prank conjecture cool monitor tint
      bgHex = 0x07101f;
      keyHex = 0x93c5fd;
      rimInt = 1.3;
      kLightInt = 3.8;
    } else if (sc.id >= 54 && sc.id <= 57) {
      // Charcoal hoodie paradox & isolated wide room dread
      bgHex = 0x03050a;
      fogDens = 0.046;
      hemiInt = 0.38;
      rimHex = 0x60a5fa;
      rimInt = 1.1;
    } else if (sc.id === 58 || sc.id === 62 || sc.id === 63) {
      // Living room window cool rainlight
      bgHex = 0x070d1a;
      hemiInt = 0.52;
      keyHex = 0x93c5fd;
      keyInt = 0.78;
      rimInt = 1.35;
      kLightInt = 2.6;
    } else if (sc.id === 71) {
      // Floor tilt / vertigo sickly amber-green
      kLightHex = 0xd9f99d;
      keyHex = 0xeab308;
      rimHex = 0x84cc16;
      rimInt = 1.15;
    } else if (sc.id >= 78 && sc.id <= 81) {
      // Incoming call: pulsing cold electric-blue screen flashes
      const buzzPulse = PHONE_BUZZES.some(([start, end]) => t >= start && t < end) ? 1 : 0;
      bgHex = 0x040814;
      hemiInt = 0.28 + buzzPulse * 0.22;
      rimHex = 0x38bdf8;
      rimInt = 0.9 + buzzPulse * 1.8;
      kLightInt = 3.6;
    } else if (sc.id >= 85 && sc.id <= 97) {
      // The Call: escalating claustrophobic chiaroscuro + warm crimson-amber rim
      bgHex = 0x040409;
      fogDens = 0.045;
      hemiInt = 0.32;
      rimHex = sc.id >= 95 ? 0xef4444 : 0xf59e0b;
      rimInt = 1.05;
      kLightInt = 4.4;
    } else if (sc.id >= 98 && sc.id <= 102) {
      // Dead line & mournful solo pendant isolation
      bgHex = 0x03050b;
      fogDens = 0.048;
      hemiInt = 0.33;
      keyInt = 0.85;
      rimHex = 0x64748b;
      rimInt = 0.75;
      kLightInt = 4.2;
    }

    scene.background.setHex(bgHex);
    scene.fog.color.setHex(bgHex);
    scene.fog.density = fogDens;
    lights.hemi.intensity = hemiInt;
    lights.key.color.setHex(keyHex);
    lights.key.intensity = keyInt;
    lights.rim.color.setHex(rimHex);
    lights.rim.intensity = rimInt;
    if (world.kitchenLight) {
      world.kitchenLight.color.setHex(kLightHex);
      world._baseKitchenInt = kLightInt;
      world.kitchenLight.position.x = (sc.id === 71 || sc.id === 95) ? Math.sin(t * 4.5) * 0.06 : 0;
    }
  }

  // Scene 103: Pendant lamp flicker & full fade to black + Brownout flicker when Daniel Mercer speaks
  if (world.kitchenLight) {
    let kInt = world._baseKitchenInt ?? (sc.id >= 24 ? 5.0 : 0.25);
    const danielSpeaking = (t >= 564.66 && t <= 597.43) || (t >= 620.05 && t <= 656.30);
    const keyBeatDip =
      (t >= 564.75 && t <= 564.92) ||
      (t >= 571.75 && t <= 571.92) ||
      (t >= 646.45 && t <= 646.62) ||
      (t >= 654.45 && t <= 654.62);
    if (keyBeatDip || (danielSpeaking && Math.sin(t * 29.0) * Math.sin(t * 11.3) > 0.78)) {
      kInt *= 0.22;
    }
    if (world.windowSweepLight) {
      if (sc.id === 92 && t >= 617.2 && t <= 619.8) {
        const u = (t - 617.2) / 2.6;
        world.windowSweepLight.intensity = Math.sin(u * Math.PI) * 14.0;
        world.windowSweepLight.target.position.set(lerp(-2.5, 2.5, u), 1.4, -0.5);
      } else {
        world.windowSweepLight.intensity = 0;
      }
    }
    if (sc.id === 103) {
      const u = clamp((t - sc.start) / (sc.end - sc.start), 0, 1);
      const flick = 1 - 0.58 * smoothstep(0.21, 0.24, u) * (1 - smoothstep(0.25, 0.31, u));
      const fade = 1 - smoothstep(698.7, 701.36, t);
      kInt = 4.2 * flick * fade;
      lights.hemi.intensity *= fade;
      lights.key.intensity *= fade;
      lights.rim.intensity *= fade;
      if (lights.chin) lights.chin.intensity *= fade;
      if (world.chairLight) world.chairLight.intensity *= fade;
      scene.background.setRGB(0.024 * fade, 0.031 * fade, 0.059 * fade);
      scene.fog.color.setRGB(0.024 * fade, 0.031 * fade, 0.059 * fade);
      if (renderer) renderer.toneMappingExposure = 1.04 * fade;
    }
    world.kitchenLight.intensity = kInt;
    world.lampShadeMat.emissiveIntensity = kInt > 1 ? 0.85 : kInt * 0.15;
  }

  // Exterior deterministic rain streaks, streetlamp buzz, laundromat cyan flicker & Scene 35 brownout
  if (world.extGroup.visible && world.rainLines) {
    const posAttr = world.rainLines.geometry.getAttribute('position');
    const seeds = world.rainSeeds;
    for (let i = 0; i < seeds.length; i++) {
      const [rx, ry, rz, spd, len] = seeds[i];
      const y = ((ry - t * spd) % 11 + 11) % 11;
      const x = rx + Math.sin(t * 0.4 + i) * 0.04;
      posAttr.setXYZ(i * 2, x, y, rz);
      posAttr.setXYZ(i * 2 + 1, x - 0.035, y + len, rz);
    }
    posAttr.needsUpdate = true;

    // South-side rim light for mailbox (62), caller silhouette (84, 87), boots (91), and doppelgänger face/scar (101)
    if (world.southRimLight) {
      if (sc.id === 101) {
        world.southRimLight.intensity = t >= 684.81 ? 2.8 : 0.75;
        world.southRimLight.color.setHex(0xfbbf24);
        world.southRimLight.position.set(-0.6, 2.25, 2.4);
      } else if (sc.id === 91) {
        world.southRimLight.intensity = 3.6;
        world.southRimLight.color.setHex(0xf59e0b);
        world.southRimLight.position.set(-0.3, 1.2, 3.0);
      } else if (sc.id === 84 || sc.id === 87) {
        world.southRimLight.intensity = 1.35;
        world.southRimLight.color.setHex(0x60a5fa);
        world.southRimLight.position.set(-0.6, 2.2, 2.5);
      } else if (sc.id === 62) {
        world.southRimLight.intensity = 1.6;
        world.southRimLight.color.setHex(0x93c5fd);
        world.southRimLight.position.set(1.2, 2.1, 1.8);
      } else if (sc.id === 61) {
        world.southRimLight.intensity = 0.8;
        world.southRimLight.color.setHex(0x60a5fa);
        world.southRimLight.position.set(0.70, 2.25, 4.9);
      } else {
        world.southRimLight.intensity = 0.65;
        world.southRimLight.color.setHex(0x93c5fd);
        world.southRimLight.position.set(-0.6, 2.1, 2.2);
      }
    }

    // Cyan vending machine deterministic flicker
    const vFlick = Math.sin(t * 23.0) * Math.sin(t * 7.3) > 0.72 ? 0.25 : 2.2;
    world.vendingMat.emissiveIntensity = vFlick;
    world.laundroLight.intensity = vFlick * 1.5;

    // Streetlamps + Scene 35 rolling brownout
    const brownout = sc.id === 35 ? 1 - smoothstep(195.4, 196.67, t) : 1.0;
    world.streetReflections.amber.opacity = 0.31 * brownout;
    world.streetReflections.cyan.opacity = 0.10 + 0.06 * vFlick * brownout;
    for (const lamp of world.streetLamps) {
      const buzz = 0.85 + 0.15 * Math.sin(t * 37.0 + lamp.idx * 2.1);
      lamp.pt.intensity = lamp.baseIntensity * buzz * brownout;
      lamp.bulbMat.emissiveIntensity = 1.8 * buzz * brownout;
    }

    // Scene 7 & 84 Bus
    world.busGroup.visible = sc.id === 7 || sc.id === 84;
    if (sc.id === 7) {
      world.busGroup.position.set(1.5 + (t - sc.start) * 5.2, 0, -0.8);
    } else if (sc.id === 84) {
      world.busGroup.position.set(-2.5 + (t - sc.start) * 1.1, 0, -0.8);
    }

    // Scene 92 Passing car
    world.carGroup.visible = sc.id === 92;
    if (sc.id === 92) {
      world.carGroup.position.set(-9.0 + (t - sc.start) * 7.5, 0, 0.9);
    }

    // Doppelgänger / Caller (Scenes 61, 84, 87, 91, 101)
    const showDop = [84, 87, 91, 101].includes(sc.id) || sc.id === 61 && t >= 373.94 && t < 374.54;
    world.doppelganger.root.visible = showDop;
    if (showDop) {
      const dp = createNeutralPose();
      dp.rootX = 0.5;
      dp.rootY = 0.14;
      dp.rootZ = 4.3;
      dp.rootRotY = Math.PI;
      dp.headRotX = sc.id === 61 ? -0.38 : -0.06;
      dp.torsoRotX += Math.sin(t * 1.85) * 0.013;
      dp.scaleY = 1 + Math.sin(t * 1.85) * 0.004;
      dp.lidDroop = 0.16 + (1 - smoothstep(0.04, 0.13, Math.abs(t - 685.27))) * 0.66;
      if (sc.id === 101) {
        dp.rootRotY = t < FACE_REVEAL ? 0.32 : -2.84;
        dp.headRotY = t < FACE_REVEAL ? 0 : -0.38;
        if (t > 686.04) {
          const leave = smoothstep(686.04, 687.3, t);
          dp.rootX -= leave * 1.2;
          dp.rootRotY = lerp(dp.rootRotY, -Math.PI / 2, leave);
          applyWalkCycle(dp, t, 5.0);
        }
      } else if (sc.id === 61) {
        dp.rootRotY = 0.22;
      } else if (sc.id === 84 || sc.id === 87) {
        setArm(dp, 'R', { lift: 1.48, out: 0.18, sweep: -0.35, elbow: 1.75 });
      } else if (sc.id === 91) {
        const shift = smoothstep(612.73, 613.06, t) + smoothstep(613.25, 613.58, t);
        dp.rootX -= shift * 0.20;
        applyWalkCycle(dp, clamp(t - 612.8, 0, 1.04), Math.PI / 0.52);
      }
      applyPose(world.doppelganger, dp);
    }
  }

  // Interior dust motes + Venetian blinds + chair wet coat + keys
  if (world.aptGroup.visible) {
    const dAttr = world.dustPoints.geometry.getAttribute('position');
    const dSeeds = world.dustSeeds;
    for (let i = 0; i < dSeeds.length; i++) {
      const [dx, dy, dz] = dSeeds[i];
      dAttr.setXYZ(
        i,
        dx + Math.sin(t * 0.45 + i) * 0.08,
        dy + Math.cos(t * 0.35 + i * 0.7) * 0.06,
        dz + Math.sin(t * 0.3 + i * 1.1) * 0.08
      );
    }
    dAttr.needsUpdate = true;
    world.chairWetCoat.visible = sc.id >= 23;
    world.chairHoodie.visible = sc.id >= 56;
    world.keysMesh.visible = t >= 122.3;
    world.deadboltMesh.rotation.x = Math.PI / 2 * smoothstep(121.69, 121.85, t);

    // Part Venetian blinds in Scenes 58 & 62
    const partBlinds = sc.id === 58 || sc.id === 62;
    for (let s = 0; s < world.blindsSlats.length; s++) {
      world.blindsSlats[s].rotation.x = partBlinds && (s === 4 || s === 5) ? 0.95 : 0.05;
    }

    // Dynamic microwave digital clock (11:32 -> 11:41, glitches to 11:24 during the phone call)
    const minute = Math.min(41, 32 + Math.floor(Math.max(0, t - 120) / 60));
    const clockGlitch = (t >= 564.75 && t < 564.92) || (t >= 654.45 && t < 654.62);
    world.updateClockText(clockGlitch ? '11:24' : `11:${minute}`);
  }

  // One wallet passes between the sidewalk, hand and table.
  const onTable = activeSet === 'apt' && sc.set === 'apt' && sc.id >= 24;
  const pickupShot = sc.id === 1 || sc.id === 18;
  const pickupTime = sc.id === 1 ? 4.36 : 97.46;
  const setDown = sc.id === 24;
  const setDownProgress = smoothstep(128.75, 129.64, t);
  const coldWallet = sc.id === 2;
  const walletOnGround = pickupShot || sc.id >= 12 && sc.id <= 17;
  world.walletMesh.visible = walletOnGround || walletDrop || coldWallet || onTable;
  const walletOpen = coldWallet || onTable && t >= 131.94;
  world.walletLeaf.rotation.z = walletOpen ? 0 : 0.20;
  world.walletLeaf.position.x = walletOpen ? 0.09 : -0.075;
  world.walletLeaf.position.y = walletOpen ? 0 : 0.029;
  if (walletOnGround || walletDrop) {
    const fall = clamp((t - WALLET_RELEASE) / (WALLET_LANDING - WALLET_RELEASE), 0, 1);
    world.walletMesh.position.copy(WALLET_ON_SIDEWALK);
    if (walletDrop) world.walletMesh.position.y = lerp(0.64, 0.155, fall * fall);
    world.walletMesh.rotation.set(walletDrop ? 0.27 * (1 - fall) : 0, 0.3, 0);
  } else if (coldWallet) {
    world.walletMesh.position.set(-0.045, 1.018, 0.083);
    world.walletMesh.rotation.set(-1.08, 0, 0);
  } else if (onTable) {
    world.walletMesh.position.set(-0.44, setDown ? lerp(1.08, 0.83, setDownProgress) : 0.83, -0.10);
    world.walletMesh.rotation.set(0, 0.2, 0);
  }

  // Daniel Mercer's 11-year-old License + Gold-to-Green Hologram Shimmer (Scene 51)
  const coldOpen = sc.id === 2 || sc.id === 3;
  const holdingLicense = coldOpen || sc.id === 28 || (sc.id >= 40 && sc.id <= 42) || (sc.id >= 50 && sc.id <= 54);
  const showDaniel = coldOpen || onTable && sc.id >= 27;
  world.danielLicenseMesh.visible = showDaniel;
  if (showDaniel) {
    if (sc.id === 2) {
      const slide = smoothstep(7.40, 8.65, t);
      world.danielLicenseMesh.position.set(0, lerp(1.055, 1.11, slide), lerp(0.132, 0.09, slide));
      world.danielLicenseMesh.rotation.set(lerp(-0.32, -0.35, slide), 0, 0);
    } else if (sc.id === 3) {
      world.danielLicenseMesh.position.set(0.0, 1.11, 0.09);
      world.danielLicenseMesh.rotation.set(-0.35 + Math.sin(t * 1.9) * 0.065, 0, 0);
    } else if (sc.id === 28 || (sc.id >= 40 && sc.id <= 42) || (sc.id >= 50 && sc.id <= 54)) {
      world.danielLicenseMesh.position.set(0.05, 1.22, -0.05);
      world.danielLicenseMesh.rotation.set(-0.6 + Math.sin(t * 2.5) * 0.18, 0.08, 0);
    } else if (sc.id === 44) {
      world.danielLicenseMesh.position.set(0.14, 1.03, -0.02);
      world.danielLicenseMesh.rotation.set(-0.6, 0, 0);
    } else {
      world.danielLicenseMesh.position.set(0.15, 0.825, -0.14);
      world.danielLicenseMesh.rotation.set(-Math.PI / 2, 0, 0.04);
    }
    const license = world.danielTextures;
    let targetTex = license.blank;
    if (coldOpen) targetTex = t >= 18.463 ? license.face : license.blank;
    else if (t >= 334.962) targetTex = license.full;
    else if (sc.id === 51 && t >= 312.5) targetTex = license.seal;
    else if (t >= 240.907) targetTex = license.namedFace;
    else if (t >= 151.574) targetTex = license.name;
    if (world.danielLicenseMesh.material.map !== targetTex) {
      world.danielLicenseMesh.material.map = targetTex;
      world.danielLicenseMesh.material.needsUpdate = true;
    }
  }

  // Marcus's Real License (Scene 49 onward)
  world.marcusLicenseMesh.visible = onTable && t >= 299;
  if (world.marcusLicenseMesh.visible) {
    world.marcusLicenseMesh.position.set(-0.14, 0.825, -0.14);
    world.marcusLicenseMesh.rotation.set(-Math.PI / 2, 0, -0.04);
  }

  // $20 Bill & Receipt (Crumpled in Scenes 27-64, Flattened in Scene 65+)
  world.twentyMesh.visible = onTable && sc.id >= 27;
  if (world.twentyMesh.visible) {
    world.twentyMesh.position.set(-0.34, 0.826, 0.18);
  }
  if (world.crumpledReceiptMesh) {
    world.crumpledReceiptMesh.visible = onTable && sc.id >= 27 && sc.id < 65;
    if (world.crumpledReceiptMesh.visible) {
      world.crumpledReceiptMesh.position.set(0.0, 0.836, 0.14);
    }
  }
  world.receiptMesh.visible = onTable && sc.id >= 65;
  if (world.receiptMesh.visible) {
    const lift = sc.id === 65
      ? smoothstep(399.54, 400.08, t) * (1 - smoothstep(400.72, 401.35, t))
      : 0;
    world.receiptMesh.position.set(0.0, 0.827 + 0.10 * lift, 0.14);
    world.receiptMesh.rotation.set(-Math.PI / 2 + 0.24 * lift, 0, 0);
    const receipts = world.receiptTextures;
    const receipt = t >= 474.144 ? receipts.full
      : t >= 472.364 ? receipts.debit
      : t >= 441.652 ? receipts.time
      : t >= 439.612 ? receipts.date
      : receipts.goods;
    world.receiptMesh.material.map = receipt;
  }

  world.posScreen.map = t >= 631.32 && sc.id === 94 ? world.posTextures.future : world.posTextures.ready;
  world.marketReceiptStrip.visible = sc.id === 94 && t >= 631.32;

  const phoneInHand = onTable && t >= ACCEPT_CALL && sc.id <= 99;
  const disconnectInsert = t >= END_CALL && t < 659.55;
  world.phoneGroup.visible = onTable && sc.id >= 31 && (t < ACCEPT_CALL || phoneInHand);
  if (world.phoneGroup.visible) {
    let mode = 'off';
    if (disconnectInsert) mode = 'ended';
    else if (phoneInHand) mode = 'off';
    else if (sc.id === 31 || sc.id === 32) mode = 'query';
    else if (sc.id === 33) mode = t >= 176.6 ? 'search' : 'query';
    else if (sc.id >= 34 && sc.id <= 44) mode = 'article';
    else if (t >= 498.50) mode = t < 514.297 ? 'ringing' : 'incoming';
    if (world.phoneScreenMat.map !== world.phoneTextures[mode]) {
      world.phoneScreenMat.map = world.phoneTextures[mode];
      world.phoneScreenMat.needsUpdate = true;
    }
    const buzzing = PHONE_BUZZES.find(([start, end]) => t >= start && t < end);
    const vib = buzzing ? Math.sin(t * 72.0) * Math.sin(Math.PI * (t - buzzing[0]) / (buzzing[1] - buzzing[0])) * 0.014 : 0;
    if ((sc.id >= 33 && sc.id <= 37) || sc.id === 43 || sc.id === 44) {
      world.phoneGroup.position.set(sc.id === 44 ? -0.13 : 0.0, 1.02, -0.04);
      world.phoneGroup.rotation.set(0.95, 0, 0);
    } else {
      world.phoneGroup.position.copy(PHONE_ON_TABLE);
      world.phoneGroup.position.x += vib;
      world.phoneGroup.position.z -= vib * 0.5;
      world.phoneGroup.rotation.set(0, 0.12 + vib * 2, 0);
    }
  }

  // Marcus Rig Visibility, Wardrobe & Pose
  marcus.root.visible = sc.pose !== 'hidden' && !hideMarcusForFlashback;
  world.handWallet.visible = sc.id === 19 || sc.id === 20 || sc.id === 22 && !deadboltInsert;
  if (marcus.root.visible) {
    marcus.setWardrobe(walletDrop ? 'coat' : sc.ward);

    // Only lip-sync during Marcus's actual spoken dialogue lines (never during narrator voiceover)
    const marcusSpeaking =
      (t >= 598.33 && t <= 599.25) || // "Who is this?"
      (t >= 604.10 && t <= 606.77) || // "How do you have my face?"
      (t >= 641.69 && t <= 643.55) || // "Why would I do that?"
      (t >= 649.18 && t <= 650.05);   // "Wait—"

    const { energy: speech, shape, stressed } = getWordSpeechState(WORD_TIMINGS, t);
    if (marcus.mouthTextures) {
      let mKey = 'smile';
      if (marcusSpeaking && speech > 0.12) {
        mKey = shape === 3 ? 'round' : shape === 2 ? 'open' : 'parted';
        marcus.mouth.scale.set(1 + speech * 0.14, 1 + speech * 0.22, 1);
      } else {
        if ([3, 13, 32, 41, 54, 61, 69, 78, 85, 86, 97].includes(sc.id)) mKey = 'parted';
        else if ([8, 17, 29, 45, 71, 95].includes(sc.id)) mKey = 'frown';
        else if ([14, 16, 20, 37, 46, 50, 52, 58, 62, 68, 80, 81, 89, 90, 96].includes(sc.id)) mKey = 'tense';
        marcus.mouth.scale.set(1, 1, 1);
      }
      if (marcus.mouth.material.map !== marcus.mouthTextures[mKey]) {
        marcus.mouth.material.map = marcus.mouthTextures[mKey];
      }
    }

    const talkEnv = marcusSpeaking ? getTalkEnvelope(SPEECH_WINDOWS, t) : 0;
    const p = buildPoseForScene(walletDrop ? { ...sc, set: 'ext', pose: 'crouchPickup' } : sc, t, talkEnv);
    if (deadboltInsert) {
      p.rootX = 3.57;
      p.rootZ = -0.43;
      setArm(p, 'R', { lift: 0, out: 0.15, elbow: 0.18 });
    }
    if (setDown || sc.id === 65) {
      const lean = setDown ? 1 - smoothstep(129.64, 130.62, t) : 1;
      p.pelvisY -= 0.19 * lean;
      p.rootZ += 0.18 * lean;
      p.torsoRotX = lerp(p.torsoRotX, 0.67, lean);
    }
    if (marcusSpeaking && stressed && speech > 0.25) p.headPivotRotX += 0.06 * speech;
    const gazeWeight = [14, 17, 32, 41, 85, 96].includes(sc.id) ? 0.25 : 0;
    applyLookAt(marcus, p, camera.position.x, camera.position.y, camera.position.z, gazeWeight);
    applyPose(marcus, p);
    const rightArm = marcus.armR;
    if (pickupShot || walletDrop) {
      const wallet = world.walletMesh;
      const lift = pickupShot ? smoothstep(pickupTime, pickupTime + 1.0, t) : 0;
      const reach = walletDrop
        ? 1 - smoothstep(WALLET_RELEASE, WALLET_RELEASE + 0.20, t)
        : smoothstep(pickupTime - 0.9, pickupTime, t);
      const wrist = rightArm.hand.getWorldPosition(new Vector3());
      wallet.position.lerp(world.handWallet.getWorldPosition(new Vector3()), lift);
      wallet.quaternion.slerp(world.handWallet.getWorldQuaternion(new Quaternion()), lift);
      const grip = wallet.localToWorld(new Vector3(0, 0.045, -0.035));
      gripProp(rightArm, wrist.lerp(grip, reach * (1 - lift)), 1);
    }
    if (deadboltInsert) {
      const lock = world.deadboltMesh;
      const grip = lock.localToWorld(new Vector3(-0.029, 0, 0.085));
      gripProp(marcus.armL, grip, -1);
    }
    if (setDown) {
      const hand = marcus.armL.hand.getWorldPosition(new Vector3());
      const grip = world.walletMesh.localToWorld(new Vector3(-0.086, 0.043, -0.012));
      gripProp(marcus.armL, grip.lerp(hand, smoothstep(129.64, 130.23, t)), -1);
    } else if (sc.id === 65) {
      const receipt = world.receiptMesh;
      const sweep = lerp(0.054, 0.116, smoothstep(400.72, 401.57, t));
      gripProp(marcus.armL, receipt.localToWorld(new Vector3(-sweep, -0.04, 0.049)), -1);
      gripProp(rightArm, receipt.localToWorld(new Vector3(sweep, 0.04, 0.049)), 1);
    }
    if (holdingLicense) {
      const card = world.danielLicenseMesh;
      gripProp(marcus.armL, card.localToWorld(new Vector3(-0.152, -0.052, -0.024)), -1);
      gripProp(marcus.armR, card.localToWorld(new Vector3(0.152, -0.052, -0.024)), 1);
    } else if (sc.id === 95 && !walletDrop) {
      gripProp(marcus.armL, new Vector3(-0.46, 0.827, lerp(0.12, 0.48, smoothstep(636.65, 637.40, t))), -1);
    }
    if (sc.id === 82 || phoneInHand) {
      const phone = world.phoneGroup;
      const lift = smoothstep(ACCEPT_CALL, 535.28, t);
      const ear = marcus.head.localToWorld(new Vector3(0.29, -0.06, 0.012));
      if (phoneInHand) {
        phone.position.copy(PHONE_ON_TABLE).lerp(ear, lift);
        phone.position.y += 0.10 * Math.sin(Math.PI * lift);
        const atEar = marcus.head.getWorldQuaternion(new Quaternion()).multiply(PHONE_AT_EAR);
        phone.quaternion.slerp(atEar, lift);
      }
      if (disconnectInsert) {
        phone.position.add(new Vector3(0.095, -0.025, 0.055));
        const normal = camera.position.clone().sub(phone.position).normalize();
        const vertical = new Vector3(0, -1, 0).addScaledVector(normal, normal.y).normalize();
        const horizontal = normal.clone().cross(vertical);
        phone.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(horizontal, normal, vertical));
        camera.position.copy(phone.position).addScaledVector(normal, 0.49);
        camera.lookAt(phone.position);
        camera.fov = 32;
        camera.updateProjectionMatrix();
      }
      const grip = phone.localToWorld(new Vector3(0.039, 0.037 * (1 - lift), 0.081));
      const reach = smoothstep(532.35, ACCEPT_CALL, t);
      gripProp(rightArm, rightArm.hand.getWorldPosition(new Vector3()).lerp(grip, reach), 1);
    }
  }
}
