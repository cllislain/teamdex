const Icon = ({ path }: { path: string }) => (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const UpIcon = () => <Icon path="M4 10l4-4 4 4" />;
export const DownIcon = () => <Icon path="M4 6l4 4 4-4" />;
export const CloseIcon = () => <Icon path="M4 4l8 8M12 4l-8 8" />;
