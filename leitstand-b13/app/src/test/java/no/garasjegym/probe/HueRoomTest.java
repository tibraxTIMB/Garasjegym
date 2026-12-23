package no.garasjegym.probe;
import org.json.*;
import org.junit.Test;
import static org.junit.Assert.*;
public class HueRoomTest {
 String group="11111111-2222-3333-4444-555555555555";
 JSONObject ref(String type,String id)throws Exception{return new JSONObject().put("rtype",type).put("rid",id);}
 JSONObject device(String id,String type)throws Exception{return new JSONObject().put("id",id).put("services",new JSONArray().put(ref(type,id+"service")));}
 JSONObject room(String name)throws Exception{return new JSONObject().put("type","room").put("metadata",new JSONObject().put("name",name))
   .put("services",new JSONArray().put(ref("grouped_light",group)))
   .put("children",new JSONArray().put(ref("device","a")).put(ref("device","b")).put(ref("device","sensor")));}
 @Test public void findsRoomAndIgnoresAccessoriesOtherRoomsAndZones()throws Exception{
  JSONArray devices=new JSONArray().put(device("a","light")).put(device("b","light")).put(device("sensor","motion")).put(device("other","light"));
  JSONArray rooms=new JSONArray().put(room("Garasje").put("type","zone")).put(room("Stove"));
  assertThrows(HueRoom.Problem.class,()->HueRoom.group(rooms,devices));
  JSONObject garage=room(" garasje ");
  rooms.put(garage);
  assertEquals(group,HueRoom.group(rooms,devices));
  garage.getJSONArray("children").put(ref("device","other"));
  assertTrue(assertThrows(HueRoom.Problem.class,()->HueRoom.group(rooms,devices)).getMessage().contains("3 lys"));
  rooms.put(room("Garasje"));
  assertThrows(HueRoom.Problem.class,()->HueRoom.group(rooms,devices));
 }
 @Test public void countsDistinctLightServices()throws Exception{
  JSONObject g=room("Garasje").put("children",new JSONArray().put(ref("device","a")));
  JSONArray rooms=new JSONArray().put(g);
  JSONObject d=device("a","light");JSONArray devices=new JSONArray().put(d);
  assertThrows(HueRoom.Problem.class,()->HueRoom.group(rooms,devices));
  d.getJSONArray("services").put(ref("light","b"));
  assertEquals(group,HueRoom.group(rooms,devices));
  g.put("services",new JSONArray());
  assertThrows(HueRoom.Problem.class,()->HueRoom.group(rooms,devices));
 }
}
