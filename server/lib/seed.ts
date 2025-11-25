// Database seeding for initial data
import { storage } from "../storage";
import { getPointsForActivity, ACTIVITY_TYPES } from "../../shared/points-config";

let usersSeedDone = false;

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

    // Create sample activities for each broker using official points config
    // Activity types aligned with documentation:
    // - Interacción Remota: zoom_broker(1), eventos_broker(1), zoom_inmobiliarias(2), zoom_cliente(3)
    // - Interacción Física: fisica_broker(3), fisica_inmobiliarias(4), fisica_cliente(5)
    // - Compromiso: apartado(10)
    // - Cierre: venta_compartida(5), venta_propia(10)
    const activityTypesToSeed = [
      { type: "zoom_broker", weight: 3 },        // 1 pt - Low value, more frequent
      { type: "eventos_broker", weight: 2 },     // 1 pt - Events
      { type: "zoom_inmobiliarias", weight: 2 }, // 2 pts - Agency zooms
      { type: "zoom_cliente", weight: 3 },       // 3 pts - Client zooms
      { type: "fisica_broker", weight: 1 },      // 3 pts - Physical broker visits
      { type: "fisica_inmobiliarias", weight: 1 }, // 4 pts - Physical agency visits
      { type: "fisica_cliente", weight: 2 },     // 5 pts - High value client visits
      { type: "apartado", weight: 1 },           // 10 pts - Reservations
      { type: "venta_compartida", weight: 1 },   // 5 pts - Shared sales
      { type: "venta_propia", weight: 1 },       // 10 pts - Own sales
    ];

    // Create weighted array for random selection
    const weightedTypes: string[] = [];
    activityTypesToSeed.forEach(({ type, weight }) => {
      for (let i = 0; i < weight; i++) {
        weightedTypes.push(type);
      }
    });

    let totalActivities = 0;
    for (const broker of brokers) {
      const brokerActivityCount = Math.floor(Math.random() * 6) + 6; // 6-12 activities per broker
      
      for (let i = 0; i < brokerActivityCount; i++) {
        const activityType = weightedTypes[Math.floor(Math.random() * weightedTypes.length)];
        const config = ACTIVITY_TYPES[activityType];
        const pointsAwarded = getPointsForActivity(activityType);
        
        // Generate a realistic timestamp within the last 30 days
        const daysAgo = Math.floor(Math.random() * 30);
        const hoursAgo = Math.floor(Math.random() * 24);
        const activityDate = new Date(Date.now() - (daysAgo * 86400000) - (hoursAgo * 3600000));
        
        await storage.createActivity({
          brokerId: broker.id,
          activityType: activityType,
          pointsAwarded,
          leadId: null,
          description: config?.labelEs || activityType,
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
