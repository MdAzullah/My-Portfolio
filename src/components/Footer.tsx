import { Heart, Code } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="relative py-8 px-4 border-t border-gray-800">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-400">
            <Code className="w-4 h-4 text-cyan-400" />
            <span className="text-sm">
              Designed & Built by <span className="text-cyan-400 font-semibold">MD Azizullah</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-gray-400 text-sm">
            <span>Made with</span>
            <Heart className="w-4 h-4 text-red-500 fill-current animate-pulse" />
            <span>using React & Tailwind CSS</span>
          </div>

          <div className="text-gray-500 text-sm">
            © {new Date().getFullYear()} All rights reserved
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-800 text-center">
          <p className="text-gray-500 text-xs">
            Portfolio website showcasing projects in Embedded Systems, IoT, and AI/ML
          </p>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 via-blue-500 to-green-500"></div>
    </footer>
  );
};

export default Footer;
