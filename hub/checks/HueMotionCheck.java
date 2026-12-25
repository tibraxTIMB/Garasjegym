package no.garasjegym.start;
import org.json.*;
import java.util.*;
import java.time.Instant;

public class HueMotionCheck{
 public static void main(String[] args)throws Exception{
  String id="00000000-1234-4321-abcd-000000000001";
  long now=Instant.parse("2026-12-25T15:00:00Z").toEpochMilli();
  JSONObject report=new JSONObject().put("motion",true).put("changed","2026-12-25T14:59:58Z");
  JSONObject m=new JSONObject().put("motion_report",report).put("motion_valid",true);
  JSONObject sample=new JSONObject().put("id",id).put("type","motion").put("enabled",true)
      .put("motion",m).put("owner",new JSONObject().put("rid","pir"));
  JSONArray devs=new JSONArray().put(new JSONObject().put("id","pir").put("metadata",new JSONObject().put("name","Garasje PIR")));
  JSONArray samples=new JSONArray().put(sample);
  assert HueMotion.resource(samples,"motion",id)==sample;
  assert HueMotion.resource(samples,"motion",id+"0")==null;
  assert HueMotion.resource(samples,"light",id)==null;
  samples.put(new JSONObject().put("type","light_level").put("id",id));
  samples.put(new JSONObject().put("type","motion").put("id","../light"));
  List<HueMotion.Sensor> sensors=HueMotion.sensors(samples,devs);
  assert sensors.size()==1 && sensors.get(0).name.startsWith("Garasje PIR");
  assert HueMotion.motion(sample,now);
  assert HueMotion.motion(sample,now+120000)==null;
  assert HueMotion.motion(sample.put("enabled",false),now)==null;
  sample.put("enabled",true);
  m.put("motion_valid",false);
  assert HueMotion.motion(sample,now)==null;
  m.put("motion_valid",true);
  report.put("motion",false);
  assert !HueMotion.motion(sample,now);
  assert HueMotion.motion(sample.put("motion",new JSONObject().put("motion",true)),now);
  assert HueMotion.motion(null,now)==null;
  assert !HueMotion.isOff(null);
  JSONObject on=new JSONObject().put("on",false);
  JSONObject group=new JSONObject().put("on",on);
  assert HueMotion.isOff(group);
  on.put("on",true);assert !HueMotion.isOff(group);
  HueMotion state=new HueMotion();
  assert state.arrival(true);assert !state.arrival(true);
  state.manualOff();assert !state.arrival(null);assert !state.arrival(true);
  assert !state.arrival(false);assert state.arrival(true);
  for(String p:new String[]{"work","rest","prepare"}){
   assert HueMotion.guard(true,p);assert !HueMotion.guard(false,p);
  }
  assert !HueMotion.guard(true,"done");assert !HueMotion.guard(true,"idle");
  System.out.println("PASS sensor discovery, status, stale events, on/off, manual override, workout guard");
 }
}
