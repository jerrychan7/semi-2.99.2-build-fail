import { Button, Popover, Tooltip } from '@douyinfe/semi-ui';

export function App() {
  return (
    <div>
      <Tooltip content="tip">
        <Button>Hover me</Button>
      </Tooltip>
      <Popover content={<div>popover</div>}>
        <Button theme="solid">Popover</Button>
      </Popover>
    </div>
  );
}
