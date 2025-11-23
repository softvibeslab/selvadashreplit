// Database seeding for initial data
import { storage } from "../storage";

let usersSeedDone = false;

function calculateActivityPoints(activityType: string): number {
  const points: Record<string, number> = {
    "zoom_broker": 1,
    "zoom_inmobiliarias": 2,
    "zoom_cliente": 3,
    "visita_fisica_broker": 3,
    "visita_fisica_cliente": 5,
    "presentacion_virtual": 10,
    "apartado": 10,
    "venta_propia": 10,
    "venta_compartida": 5,
  };
  return points[activityType] || 0;
}

export async function seedDatabase() {
  try {
    console.log("[Seed] Checking if database needs seeding...");

    // Check if users already exist
    if (!usersSeedDone) {
      try {
        const adminExists = await storage.getUserByEmail("admin@selvadentrotulum.com");
        const brokerExists = await storage.getUserByEmail("mmolina@selvadentrotulum.com");
        
        if (!adminExists) {
          await storage.createUser({
            email: "admin@selvadentrotulum.com",
            name: "Admin",
            role: "admin",
          });
          console.log("[Seed] Created admin user");
        }
        
        if (!brokerExists) {
          await storage.createUser({
            email: "mmolina@selvadentrotulum.com",
            name: "Mariano Molina",
            role: "broker",
            ghlId: "NbVUWwCOFUA5phlcZpGm",
            ghlType: "ACCOUNT-USER",
          });
          console.log("[Seed] Created broker user (Mariano Molina)");
        }
        
        usersSeedDone = true;
      } catch (error) {
        console.error("[Seed] Error seeding users:", error);
      }
    }

    // Check if brokers already exist
    const existingBrokers = await storage.getAllBrokers();
    if (existingBrokers.length > 0) {
      console.log(`[Seed] Database already has ${existingBrokers.length} brokers, skipping seed`);
      return;
    }

    console.log("[Seed] Seeding database with initial data...");

    // Create brokers
    const brokerNames = [
      { name: "Mafer González", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mafer" },
      { name: "Mariano Torres", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mariano" },
      { name: "Pablo Méndez", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Pablo" },
      { name: "Jaquelite Ruiz", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Jaquelite" },
      { name: "Raquel Sánchez", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Raquel" },
    ];

    const brokers = [];
    for (const { name, avatar } of brokerNames) {
      const broker = await storage.createBroker({
        name,
        avatarUrl: avatar,
        status: "active",
        monthlyGoalPoints: 270,
      });
      brokers.push(broker);
    }

    console.log(`[Seed] Created ${brokers.length} brokers`);

    // Create sample activities for each broker
    const activityTypes = [
      { type: "zoom_broker", count: 5 },
      { type: "zoom_inmobiliarias", count: 3 },
      { type: "zoom_cliente", count: 4 },
      { type: "visita_fisica_broker", count: 2 },
      { type: "visita_fisica_cliente", count: 2 },
      { type: "presentacion_virtual", count: 2 },
      { type: "apartado", count: 3 },
      { type: "venta_propia", count: 1 },
      { type: "venta_compartida", count: 1 },
    ];

    let totalActivities = 0;
    for (const broker of brokers) {
      const brokerActivityCount = Math.floor(Math.random() * 5) + 5; // 5-10 activities per broker
      
      for (let i = 0; i < brokerActivityCount; i++) {
        const activityType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
        const pointsAwarded = calculateActivityPoints(activityType.type);
        
        await storage.createActivity({
          brokerId: broker.id,
          activityType: activityType.type,
          pointsAwarded,
          leadId: null,
          description: `${activityType.type} - Demo`,
        });
        totalActivities++;
      }
    }

    console.log(`[Seed] Created ${totalActivities} activities`);

    // Create sample leads
    const leadNames = [
      { name: "Carlos Rodríguez", email: "carlos.r@email.com", source: "Facebook", budget: 350000, intent: 92, sentiment: "positive" },
      { name: "Ana Martínez", email: "ana.m@email.com", source: "Google", budget: 420000, intent: 85, sentiment: "positive" },
      { name: "Roberto Silva", email: "roberto.s@email.com", source: "Website", budget: 280000, intent: 78, sentiment: "neutral" },
      { name: "Laura Gómez", email: "laura.g@email.com", source: "Referral", budget: 500000, intent: 65, sentiment: "positive" },
      { name: "Diego Pérez", email: "diego.p@email.com", source: "Facebook", budget: 310000, intent: 58, sentiment: "neutral" },
      { name: "Sofia Hernández", email: "sofia.h@email.com", source: "Google", budget: 390000, intent: 45, sentiment: "negative" },
      { name: "Miguel Ángel Torres", email: "miguel.t@email.com", source: "Website", budget: 270000, intent: 32, sentiment: "negative" },
    ];

    const statuses = ["new", "qualified", "contacted", "booked"];
    let leadsCreated = 0;

    for (const { name, email, source, budget, intent, sentiment } of leadNames) {
      await storage.createLead({
        name,
        email,
        phone: `+52 ${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
        source,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        budget,
        aiIntent: intent,
        aiSentiment: sentiment,
        assignedTo: brokers[Math.floor(Math.random() * brokers.length)].id,
      });
      leadsCreated++;
    }

    console.log(`[Seed] Created ${leadsCreated} leads`);
    console.log("[Seed] Database seeding completed successfully!");
  } catch (error) {
    console.error("[Seed] Error seeding database:", error);
    throw error;
  }
}
