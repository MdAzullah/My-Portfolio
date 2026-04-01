import { motion } from 'framer-motion';
import { Code, Cpu, Wifi, CircuitBoard } from 'lucide-react';

const About = () => {
  const skills = [
    { name: 'C++', level: 91, icon: Code, color: 'from-cyan-500 to-blue-500' },
    { name: 'Python', level: 85, icon: Code, color: 'from-blue-500 to-green-500' },
    { name: 'Embedded Systems', level: 88, icon: Cpu, color: 'from-green-500 to-cyan-500' },
    { name: 'IoT', level: 82, icon: Wifi, color: 'from-cyan-500 to-green-400' },
    { name: 'PCB Design', level: 75, icon: CircuitBoard, color: 'from-blue-500 to-cyan-500' },
  ];

  return (
    <section id="about" className="relative py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-5xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-green-400 text-transparent bg-clip-text">
            About Me
          </h2>
          <div className="w-24 h-1 bg-gradient-to-r from-cyan-500 to-green-500 mx-auto mb-8"></div>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <p className="text-gray-300 text-lg leading-relaxed mb-6">
              I'm an Electronics & Communication Engineering student with a passion for creating innovative
              solutions that bridge hardware and software. My expertise spans across embedded systems,
              IoT applications, and artificial intelligence.
            </p>
            <p className="text-gray-400 leading-relaxed mb-6">
              I enjoy working on projects that challenge me to think creatively and solve real-world problems.
              From designing PCBs to developing intelligent systems, I'm constantly exploring new technologies
              and pushing the boundaries of what's possible.
            </p>
            <p className="text-gray-400 leading-relaxed">
              My goal is to leverage my skills in embedded systems and AI/ML to develop cutting-edge
              solutions that make a positive impact on society.
            </p>
          </motion.div>

          <div className="space-y-6">
            {skills.map((skill, index) => (
              <motion.div
                key={skill.name}
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="group"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 bg-gradient-to-r ${skill.color} rounded-lg`}>
                      <skill.icon className="w-5 h-5 text-black" />
                    </div>
                    <span className="text-white font-semibold">{skill.name}</span>
                  </div>
                  <span className="text-cyan-400 font-mono">{skill.level}%</span>
                </div>
                <div className="relative h-3 bg-gray-800 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${skill.level}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, delay: index * 0.1 + 0.3 }}
                    className={`h-full bg-gradient-to-r ${skill.color} rounded-full relative`}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                  </motion.div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
