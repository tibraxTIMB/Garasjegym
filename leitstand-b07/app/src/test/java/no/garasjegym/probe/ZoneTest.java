package no.garasjegym.probe;
import org.json.*;
import org.junit.Test;
import static org.junit.Assert.*;
public class ZoneTest {
 @Test public void targetsOnlyTheTwoLightZone() throws Exception {
  String id="12345678-0000-4000-8000-000000000000";
  JSONObject zone=new JSONObject().put("metadata",new JSONObject().put("name","Garasje"))
    .put("services",new JSONArray().put(new JSONObject().put("rtype","grouped_light").put("rid",id)));
  JSONArray lights=new JSONArray();
  zone.put("children",lights);
  JSONArray zones=new JSONArray().put(new JSONObject("{\"metadata\":{\"name\":\"Stove\"}}")).put(zone);
  for(int n=0;n<4;n++){
   assertEquals(n==2?id:"",Zone.group(zones));
   lights.put(new JSONObject().put("rtype","light").put("rid",id.substring(0,35)+n));
  }
  lights.remove(2);lights.remove(2);
  assertEquals("",Zone.group(zones.put(zone)));
  zones.remove(2);zone.remove("services");
  assertEquals("",Zone.group(zones));
 }
}
